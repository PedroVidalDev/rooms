# Guia de Implementação: Fluxo de Denúncia (Report Flow)

Este documento descreve a arquitetura recomendada para implementar um fluxo completo de denúncia de usuários neste projeto (**Express + Prisma + PostgreSQL + Redis + Colyseus + WebRTC P2P**), salvando no banco de dados:

- `reportedUserId` (e `reporterUserId`)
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
    participant B as Backend Express<br/>(POST /reports)
    participant S as Storage Privado<br/>(storage/reports/)
    participant DB as PostgreSQL<br/>(tb_reports)

    Note over U,V: Enquanto a voz está ligada, o navegador mantém<br/>os últimos 15-30s de áudio de cada peer em memória.
    Note over R: A cada mensagem "chat" no EnglishRoom,<br/>o servidor salva uma cópia na lista do Redis.

    U->>V: getPeerAudioSnapshot(targetSessionId)
    V-->>U: Blob (.webm / .wav) ou null
    U->>B: POST /reports (multipart/form-data + Bearer JWT)
    B->>B: authenticateToken -> reporterUserId (req.user.sub)
    B->>B: Valida DTO, anti-autodenúncia e rate limit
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

Adicione o model `Report` em `backend/prisma/schema.prisma`.

**Boas práticas aplicadas:**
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

model Report {
  id                Int          @id @default(autoincrement())
  reportedUserId    Int
  reporterUserId    Int
  roomId            String?
  roomName          String?
  reason            String
  description       String?
  recentMessages    Json         // [{ id, type, playerId, sender, message, timestamp }]
  voiceRecordingUrl String?      // Nullable: voz pode estar desligada
  status            ReportStatus @default(PENDING)
  createdAt         DateTime     @default(now())

  reportedUser User @relation("ReportsReceived", fields: [reportedUserId], references: [id])
  reporterUser User @relation("ReportsFiled", fields: [reporterUserId], references: [id])

  @@index([reportedUserId])
  @@index([reporterUserId])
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

Depois, gere e aplique a migration:

```bash
cd backend
npx prisma migrate dev --name create_reports_table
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

### Rota e Middlewares (`report.router.ts`)
- Endpoint: `POST /reports`
- Middlewares na ordem:
  1. `authenticateToken` (`backend/src/middlewares/authMiddleware.ts`) — injeta `req.user.sub` como `reporterUserId`
  2. `multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }).single("voiceFile")` — mesmo padrão de `skinFile` em `backend/src/user/routers/user.router.ts`
  3. Middleware para anexar `req.file` ao `req.body` (similar a `attachSkinFileToBody.ts`)
  4. `validateData(CreateReportDto)` com Zod (validando `reportedUserId`, `roomId`, `reason`, `description` opcional e MIME type permitido para áudio: `audio/webm`, `audio/ogg`, `audio/wav`)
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
   - Crie um componente seguindo o padrão de `KickConfirmModal` para o usuário selecionar o motivo (ex.: *Assédio*, *Discurso de ódio*, *Spam*, *Outro*) e opcionalmente escrever uma observação.
3. **Expor o snapshot de voz no `VoiceChatControls`**:
   - Via `ref` (`useImperativeHandle`) ou callback passado a partir de `frontend/src/pages/Room/index.tsx`, exponha:
     ```ts
     getPeerAudioSnapshot(peerSessionId: string): Promise<Blob | null>
     ```
4. **Envio da denúncia no `ThreeRoom` (`frontend/src/pages/Room/index.tsx`)**:
   - Ao confirmar no `ReportModal`:
     1. Chame `getPeerAudioSnapshot(targetSessionId)` para obter o `Blob` de áudio (ou `null` se a voz estiver desligada).
     2. Monte um `FormData` com `reportedUserId`, `roomId`, `roomName`, `reason`, `description` e `voiceFile` (se existir).
     3. Envie `POST /reports` com `Authorization: Bearer <token>` (recuperado de `AUTH_TOKEN_STORAGE_KEY`) e exiba feedback visual de confirmação ao usuário.

---

## 7. Validações, Edge Cases e Privacidade

- **Anti-autodenúncia**: rejeitar no backend se `reportedUserId === req.user.sub`.
- **Existência do usuário**: confirmar que `reportedUserId` existe em `tb_users` antes de criar o registro.
- **Rate limit / Deduplicação**: impedir que o mesmo `reporterUserId` abra múltiplas denúncias contra o mesmo `reportedUserId` em um intervalo curto (ex.: 5 minutos), usando Redis ou consulta recente no Prisma.
- **Voz desligada**: o fluxo deve funcionar normalmente quando `voiceFile` não for enviado (`voiceRecordingUrl: null`).
- **Privacidade / LGPD**:
  - Informe nos termos/UI que o áudio recente da sala pode ser armazenado temporariamente em buffer para fins de moderação em caso de denúncia.
  - Configure uma política de retenção/expurgo (por exemplo, um job agendado usando **BullMQ**, que já está no projeto) para apagar arquivos de áudio de denúncias antigas ou já encerradas (ex.: após 30 dias).

---

## 8. Checklist de Implementação

- [ ] Adicionar `Report` e `ReportStatus` em `backend/prisma/schema.prisma` e rodar migration
- [ ] Criar serviço de buffer de chat no Redis e integrá-lo ao handler `"chat"` em `backend/src/colyseus/EnglishRoom.ts`
- [ ] Criar módulo `backend/src/report/` (`dto`, `entity`, `repository`, `service`, `controller`, `router`, `container`)
- [ ] Configurar pasta privada `backend/storage/reports/` (e adicioná-la ao `.gitignore`)
- [ ] Implementar buffer circular de áudio por peer em `VoiceChatControls/index.tsx` e expor `getPeerAudioSnapshot`
- [ ] Adicionar `"Denunciar"` e `ReportModal` em `PlayersList/index.tsx` e conectar o envio `POST /reports` em `Room/index.tsx`
- [ ] Adicionar aviso de privacidade e rotina de limpeza de áudios antigos
