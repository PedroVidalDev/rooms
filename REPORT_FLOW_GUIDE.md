# Guia de Implementação: Fluxo de Denúncia (Report Flow)

Este documento descreve a arquitetura recomendada para implementar um fluxo completo de denúncia de usuários neste projeto (**Express + Prisma + PostgreSQL + Redis + Colyseus + WebRTC P2P**), salvando no banco de dados:

- `reportedUserId` (e `reporterUserId`)
- `reasonId` (motivo selecionado de uma tabela de domínio/enum de razões comuns) e `description` (breve descrição opcional)
- Data e hora do momento da denúncia (`createdAt`)
- Snapshot das mensagens recentes do chat
- Registro de voz do momento da denúncia (quando a voz estiver ativa)

---

## 1. Visão Geral da Arquitetura

O fluxo combina captura **server-side** das mensagens recentes (para evitar adulteração pelo cliente) com captura **client-side** de um buffer circular de áudio do peer denunciado (adequado à arquitetura atual de WebRTC P2P):

```mermaid
sequenceDiagram
    autonumber
    participant U as Frontend (Denunciante)
    participant V as VoiceChatControls<br/>(Buffer Circular 15-30s)
    participant R as Redis<br/>(room:{roomId}:chat)
    participant B as Backend Express<br/>(GET /reports/reasons<br/>POST /reports)
    participant S as Storage Privado<br/>(storage/reports/)
    participant DB as PostgreSQL<br/>(tb_reports /<br/>tb_report_reasons)

    Note over U,V: Enquanto a voz está ligada, o navegador mantém<br/>os últimos 15-30s de áudio de cada peer em memória.
    Note over R: A cada mensagem "chat" no EnglishRoom,<br/>o servidor salva uma cópia na lista do Redis.

    U->>B: GET /reports/reasons (Bearer JWT)
    B->>DB: SELECT * FROM tb_report_reasons WHERE isActive = true
    DB-->>B: Lista de motivos ativos
    B-->>U: Motivos selecionáveis no modal

    U->>V: getPeerAudioSnapshot(targetSessionId)
    V-->>U: Blob (.webm / .wav) ou null
    U->>B: POST /reports (multipart/form-data: reasonId, description?, voiceFile?)
    B->>B: authenticateToken -> reporterUserId (req.user.sub)
    B->>B: Valida DTO, reasonId ativo, anti-autodenúncia e rate limit
    B->>R: LRANGE room:{roomId}:chat 0 29
    R-->>B: Snapshot das mensagens recentes
    opt voiceFile enviado
        B->>S: Salva arquivo de áudio com UUID (fora de /uploads público)
        S-->>B: Caminho/chave privada do arquivo
    end
    B->>DB: INSERT INTO tb_reports (...)
    DB-->>B: Report criado
    B-->>U: 201 Created
```

---

## 2. Passo 1: Modelagem no Banco de Dados (Prisma)

Adicione a tabela de domínio/enum `ReportReason` (`tb_report_reasons`) e o model `Report` (`tb_reports`) em `backend/prisma/schema.prisma`.

**Boas práticas aplicadas:**
- **Tabela de domínio/enum de motivos (`tb_report_reasons`)**: em vez de salvar `reason` como texto livre, os motivos comuns ficam centralizados em uma tabela própria tipada pelo enum `ReportReasonCode` e referenciados via chave estrangeira (`reasonId`). Isso padroniza a triagem/métricas de moderação, permite exibir rótulos amigáveis no frontend e possibilita desativar motivos (`isActive`) sem quebrar o histórico. *(Se futuramente quiser cadastrar motivos dinâmicos sem migrations, basta trocar `code` para `String @unique`.)*
- **Breve descrição opcional (`description`)**: o denunciante precisa apenas selecionar um dos motivos comuns da tabela; a descrição em texto livre é totalmente opcional e curta (ex.: máximo de 500 caracteres) para contexto complementar.
- **Não salve binário de áudio no PostgreSQL**: armazene apenas o caminho/chave do arquivo (`voiceRecordingUrl`), seguindo o padrão já adotado por `skinUrl` em `User`.
- **Use `Json` para `recentMessages`**: garante um snapshot imutável do contexto exato no momento da denúncia.
- **Armazene também `reporterUserId`**: essencial para evitar spam, autodenúncia e facilitar auditoria.

```prisma
enum ReportStatus {
  PENDING
  REVIEWED
  DISMISSED
  ACTION_TAKEN
}

enum ReportReasonCode {
  HARASSMENT
  HATE_SPEECH
  OFFENSIVE_LANGUAGE
  SPAM_OR_DISRUPTION
  INAPPROPRIATE_CONTENT
  OTHER
}

model ReportReason {
  id           Int              @id @default(autoincrement())
  code         ReportReasonCode @unique
  label        String           // Texto exibido no seletor da UI
  description  String?          // Explicação curta opcional do motivo
  isActive     Boolean          @default(true)
  displayOrder Int              @default(0)
  createdAt    DateTime         @default(now())

  reports Report[]

  @@map("tb_report_reasons")
}

model Report {
  id                Int          @id @default(autoincrement())
  reportedUserId    Int
  reporterUserId    Int
  reasonId          Int
  roomId            String?
  roomName          String?
  description       String?      // Breve descrição opcional escrita pelo denunciante (ex.: máx. 500 chars)
  recentMessages    Json         // [{ id, type, playerId, sender, message, timestamp }]
  voiceRecordingUrl String?      // Nullable: voz pode estar desligada
  status            ReportStatus @default(PENDING)
  createdAt         DateTime     @default(now())

  reportedUser User         @relation("ReportsReceived", fields: [reportedUserId], references: [id])
  reporterUser User         @relation("ReportsFiled", fields: [reporterUserId], references: [id])
  reason       ReportReason @relation(fields: [reasonId], references: [id])

  @@index([reportedUserId])
  @@index([reporterUserId])
  @@index([reasonId])
  @@index([createdAt])
  @@map("tb_reports")
}
```

Adicione as relações correspondentes no model `User`:

```prisma
model User {
  // ... campos existentes ...
  reportsReceived Report[] @relation("ReportsReceived")
  reportsFiled    Report[] @relation("ReportsFiled")

  @@map("tb_users")
}
```

### Seed inicial das razões comuns (`backend/src/database/seed.ts`)

Popule `tb_report_reasons` usando `upsert` por `code` (seguindo o mesmo padrão já adotado para `SEED_USERS` em `backend/src/database/seed.ts`):

| `displayOrder` | `code` | `label` | `description` |
| --- | --- | --- | --- |
| 1 | `HARASSMENT` | Assédio ou intimidação | Perseguição, ameaças ou comportamento abusivo |
| 2 | `HATE_SPEECH` | Discurso de ódio | Ofensas discriminatórias ou preconceituosas |
| 3 | `OFFENSIVE_LANGUAGE` | Linguagem ofensiva | Xingamentos ou conteúdo impróprio no chat ou na voz |
| 4 | `SPAM_OR_DISRUPTION` | Spam ou perturbação | Flood no chat ou ruído proposital no microfone |
| 5 | `INAPPROPRIATE_CONTENT` | Conteúdo inadequado | Nome, avatar/skin ou comportamento impróprio na sala |
| 6 | `OTHER` | Outro motivo | Outra situação que viola as regras da comunidade |

Depois, gere/aplique a migration e rode o seed:

```bash
cd backend
npx prisma migrate dev --name create_reports_and_reasons_tables
npm run seed
```

---

## 3. Passo 2: Captura das Mensagens Recentes (Server-Side)

Atualmente, as mensagens do chat ficam apenas em memória no estado do Colyseus (`this.state.chat` em `backend/src/colyseus/EnglishRoom.ts`), onde cada `ChatMessage` (`backend/src/colyseus/RoomState.ts`) já contém `id`, `type`, `playerId` (o `User.id` do banco), `sender`, `message` e `timestamp`.

### Por que capturar no servidor e não enviar do frontend?
Se o frontend enviar o array de mensagens no body do `POST /reports`, um usuário mal-intencionado pode falsificar mensagens que o denunciado nunca enviou.

### Como implementar usando o Redis já existente no projeto
O projeto já possui Redis rodando em `backend/docker-compose.yml` e a biblioteca `ioredis` instalada em `backend/package.json`.

1. Crie um pequeno serviço (ex.: `RoomChatBufferService`) que grava na chave `room:${roomId}:chat`:
   - `LPUSH` com o JSON da mensagem
   - `LTRIM 0 49` para manter no máximo as últimas 50 mensagens
   - `EXPIRE` de `900` segundos (15 minutos), para que as mensagens continuem disponíveis mesmo que o denunciado saia ou a sala feche segundos antes do envio da denúncia
2. Em `backend/src/colyseus/EnglishRoom.ts`, dentro de `this.onMessage("chat", ...)`, chame o buffer do Redis sempre que uma nova `ChatMessage` for criada.
3. No `ReportService`, ao receber `POST /reports` com `roomId`, leia as últimas 20–30 mensagens diretamente do Redis (incluindo o contexto da conversa da sala, não apenas as falas isoladas do denunciado).

---

## 4. Passo 3: Captura do Registro de Voz

Hoje o chat de voz em `frontend/src/pages/Room/components/VoiceChatControls/index.tsx` funciona em **WebRTC Peer-to-Peer (P2P)**: o servidor Colyseus apenas retransmite sinalização (`offer`, `answer`, `ice-candidate`) e **nunca recebe os bytes de áudio**.

Existem duas abordagens possíveis:

### Opção A: Buffer Circular no Cliente *(Recomendada para a arquitetura atual)*

Em `VoiceChatControls/index.tsx`, dentro do callback `peerConnection.ontrack`, o navegador do denunciante já recebe o `remoteStream` (`MediaStream`) de cada `peerSessionId`.

Você pode manter um buffer circular em memória dos últimos **15 a 30 segundos** por `peerSessionId` (limpo automaticamente ao desconectar ou sair da sala).

> **Atenção — Armadilha clássica do `MediaRecorder` com WebM:**
> Se você usar um único `MediaRecorder` com `timeslice` e for descartando chunks antigos para manter apenas os últimos 30s, o arquivo final ficará **corrompido/inreproduzível**, pois o cabeçalho EBML do container WebM existe apenas no primeiro chunk.

**Duas formas limpas de evitar áudio corrompido:**

1. **`MediaRecorder` rotativo (mais simples):**
   - A cada 15 segundos, finalize o `MediaRecorder` atual (gerando um `Blob` `.webm` completo e válido) e inicie um novo.
   - Mantenha em memória o último bloco completo de 15s + o gravador em andamento (ou 2 gravadores defasados/sobrepostos).
   - No momento da denúncia, finalize o gravador atual e exporte o clipe válido de 15–30s (ou concatene apenas se re-encodar, ou envie o último segmento válido + o segmento recém-finalizado).
2. **Ring Buffer PCM via Web Audio API (`AudioWorklet`) *(mais preciso)*:**
   - Conecte o `remoteStream` a um `AudioContext` com `AudioWorkletNode`.
   - Armazene os últimos 20–30 segundos de áudio mono (ex.: 16 kHz) em um `Float32Array` circular na memória.
   - **Apenas quando o usuário confirmar a denúncia**, converta o buffer para `.wav` (ou encode para Opus/WebM). Zero corrupção de cabeçalho e duração exata.

**Limitações da Opção A:**
- Só gera áudio se tanto o denunciante quanto o denunciado estiverem com a voz ativada no momento (`voiceRecordingUrl` deve ser opcional/`null`).
- Como o arquivo vem do cliente, tecnicamente um usuário avançado poderia tentar enviar um áudio adulterado (aceitável para MVP e aplicativos de pequeno/médio porte).

### Opção B: Gravação Server-Side via SFU *(Evolução futura / Anti-fraude)*

Se futuramente você precisar de evidências de voz à prova de adulteração ou salas com mais de ~8 jogadores, substitua o WebRTC P2P por um servidor de mídia SFU (**LiveKit** ou **Mediasoup**). Como o áudio passa pelo servidor, o próprio backend mantém o ring buffer por usuário e recorta o trecho no momento da denúncia.

---

## 5. Passo 4: Módulo Backend (`backend/src/report/`)

Siga o mesmo padrão modular já usado em `backend/src/user/` (`tsyringe`, `zod`, `multer`, `Prisma`):

```text
backend/src/report/
├── container.ts
├── controllers/
│   └── report.controller.ts
├── dtos/
│   └── createReport.dto.ts
├── entities/
│   └── report.entity.ts
├── repositories/
│   └── report.repository.ts
├── routers/
│   └── report.router.ts
└── services/
    └── report.service.ts
```

### Rotas e Middlewares (`report.router.ts`)
- Endpoint `GET /reports/reasons`:
  - Middleware `authenticateToken`
  - Retorna os motivos ativos (`isActive: true`) de `tb_report_reasons` ordenados por `displayOrder` (`id`, `code`, `label`, `description`) para popular o seletor no modal do frontend.
- Endpoint `POST /reports`:
  - Middlewares na ordem:
    1. `authenticateToken` (`backend/src/middlewares/authMiddleware.ts`) — injeta `req.user.sub` como `reporterUserId`
    2. `multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }).single("voiceFile")` — mesmo padrão de `skinFile` em `backend/src/user/routers/user.router.ts`
    3. Middleware para anexar `req.file` ao `req.body` (similar a `attachSkinFileToBody.ts`)
    4. `validateData(CreateReportDto)` com Zod (validando `reportedUserId`, `reasonId` como inteiro positivo via `z.coerce.number().int().positive()`, `roomId`, `description` opcional e curta — ex.: `z.string().trim().max(500).optional()` — e MIME type permitido para áudio: `audio/webm`, `audio/ogg`, `audio/wav`)
  - No `ReportService`, validar se `reasonId` existe em `tb_report_reasons` e está com `isActive: true` antes de persistir.
- Registre `import "./report/container.js";` em `backend/src/container.ts` e monte `app.use("/reports", reportRoutes);` em `backend/src/index.ts`.

### Segurança Crítica: Armazenamento Privado do Áudio
Em `backend/src/index.ts`, a pasta `/uploads` é servida **publicamente** via `express.static`:

```ts
app.use("/uploads", ..., express.static(path.resolve(process.cwd(), "uploads")));
```

**Nunca salve gravações de denúncias dentro de `uploads/`**, pois qualquer pessoa com o link conseguiria ouvir gravações privadas de outros usuários.

Em vez disso:
- Salve em um diretório privado fora de `uploads/` (ex.: `backend/storage/reports/<uuid>.webm`) — ou em um bucket privado (GCS/S3) em produção.
- Sirva o áudio apenas por um endpoint autenticado de moderação/administração (ex.: `GET /admin/reports/:id/audio`).

---

## 6. Passo 5: Integração no Frontend

O projeto já tem quase toda a estrutura de UI necessária para encaixar o fluxo:

1. **Botão no menu de jogadores (`PlayersList`)**:
   - Em `frontend/src/pages/Room/components/RoomHud/components/PlayersList/index.tsx`, cada jogador já possui um menu `⋮` com a ação `"Expulsar"`.
   - Adicione a opção `"Denunciar"` logo abaixo (habilitada para todos os jogadores, exceto `isSelf`).
   - Cada item já dispõe de:
     - `player.id` → usado como `reportedUserId` no banco
     - `playerSessionId` → usado para localizar o buffer de áudio daquele peer no `VoiceChatControls`
2. **Modal de confirmação (`ReportModal`)**:
   - Crie um componente seguindo o padrão de `KickConfirmModal`.
   - Ao abrir (ou ao entrar na sala), carregue a lista de motivos ativos de `GET /reports/reasons` para exibição como opções selecionáveis (lista de cards/radio buttons ou select).
   - O usuário **seleciona um motivo** (`reasonId`, obrigatório) e pode preencher apenas uma **breve descrição opcional** (`description`, ex.: `textarea` com `maxLength={500}` e placeholder *"Descreva brevemente o ocorrido (opcional)"*).
   - O botão de enviar denúncia fica habilitado assim que um motivo for selecionado, sem obrigar o preenchimento da descrição.
3. **Expor o snapshot de voz no `VoiceChatControls`**:
   - Via `ref` (`useImperativeHandle`) ou callback passado a partir de `frontend/src/pages/Room/index.tsx`, exponha:
     ```ts
     getPeerAudioSnapshot(peerSessionId: string): Promise<Blob | null>
     ```
4. **Envio da denúncia no `ThreeRoom` (`frontend/src/pages/Room/index.tsx`)**:
   - Ao confirmar no `ReportModal`:
     1. Chame `getPeerAudioSnapshot(targetSessionId)` para obter o `Blob` de áudio (ou `null` se a voz estiver desligada).
     2. Monte um `FormData` com `reportedUserId`, `roomId`, `roomName`, `reasonId`, `description` (se preenchida) e `voiceFile` (se existir).
     3. Envie `POST /reports` com `Authorization: Bearer <token>` (recuperado de `AUTH_TOKEN_STORAGE_KEY`) e exiba feedback visual de confirmação ao usuário.

---

## 7. Validações, Edge Cases e Privacidade

- **Anti-autodenúncia**: rejeitar no backend se `reportedUserId === req.user.sub`.
- **Existência do usuário**: confirmar que `reportedUserId` existe em `tb_users` antes de criar o registro.
- **Motivo válido e ativo**: confirmar que `reasonId` existe em `tb_report_reasons` com `isActive: true`; aceitar `description` vazia/omitida e limitar seu tamanho (ex.: até 500 caracteres).
- **Rate limit / Deduplicação**: impedir que o mesmo `reporterUserId` abra múltiplas denúncias contra o mesmo `reportedUserId` em um intervalo curto (ex.: 5 minutos), usando Redis ou consulta recente no Prisma.
- **Voz desligada**: o fluxo deve funcionar normalmente quando `voiceFile` não for enviado (`voiceRecordingUrl: null`).
- **Privacidade / LGPD**:
  - Informe nos termos/UI que o áudio recente da sala pode ser armazenado temporariamente em buffer para fins de moderação em caso de denúncia.
  - Configure uma política de retenção/expurgo (por exemplo, um job agendado usando **BullMQ**, que já está no projeto) para apagar arquivos de áudio de denúncias antigas ou já encerradas (ex.: após 30 dias).

---

## 8. Checklist de Implementação

- [ ] Adicionar `ReportReason`, `ReportReasonCode`, `Report` e `ReportStatus` em `backend/prisma/schema.prisma`, rodar migration e popular `tb_report_reasons` via `backend/src/database/seed.ts`
- [ ] Criar serviço de buffer de chat no Redis e integrá-lo ao handler `"chat"` em `backend/src/colyseus/EnglishRoom.ts`
- [ ] Criar módulo `backend/src/report/` (`dto`, `entity`, `repository`, `service`, `controller`, `router`, `container`) com `GET /reports/reasons` e `POST /reports`
- [ ] Configurar pasta privada `backend/storage/reports/` (e adicioná-la ao `.gitignore`)
- [ ] Implementar buffer circular de áudio por peer em `VoiceChatControls/index.tsx` e expor `getPeerAudioSnapshot`
- [ ] Adicionar `"Denunciar"` e `ReportModal` (seletor de motivos de `GET /reports/reasons` + breve descrição opcional) em `PlayersList/index.tsx` e conectar o envio `POST /reports` em `Room/index.tsx`
- [ ] Adicionar aviso de privacidade e rotina de limpeza de áudios antigos
