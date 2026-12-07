import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcrypt";
import { ReportReasonCode } from "../generated/prisma/enums.js";
import { prisma } from "./client.js";

const SEED_USERS = [
  {
    name: "User One",
    email: "user1@example.com",
    password: "password123",
  },
  {
    name: "User Two",
    email: "user2@example.com",
    password: "password123",
  },
];

const SEED_REPORT_REASONS: Array<{
  code: ReportReasonCode;
  label: string;
  description: string;
  displayOrder: number;
}> = [
  {
    code: ReportReasonCode.HARASSMENT,
    label: "Assédio ou intimidação",
    description: "Perseguição, ameaças ou comportamento abusivo",
    displayOrder: 1,
  },
  {
    code: ReportReasonCode.HATE_SPEECH,
    label: "Discurso de ódio",
    description: "Ofensas discriminatórias ou preconceituosas",
    displayOrder: 2,
  },
  {
    code: ReportReasonCode.OFFENSIVE_LANGUAGE,
    label: "Linguagem ofensiva",
    description: "Xingamentos ou conteúdo impróprio no chat ou na voz",
    displayOrder: 3,
  },
  {
    code: ReportReasonCode.SPAM_OR_DISRUPTION,
    label: "Spam ou perturbação",
    description: "Flood no chat ou ruído proposital no microfone",
    displayOrder: 4,
  },
  {
    code: ReportReasonCode.INAPPROPRIATE_CONTENT,
    label: "Conteúdo inadequado",
    description: "Nome, avatar/skin ou comportamento impróprio na sala",
    displayOrder: 5,
  },
  {
    code: ReportReasonCode.OTHER,
    label: "Outro motivo",
    description: "Outra situação que viola as regras da comunidade",
    displayOrder: 6,
  },
];

export async function seed(): Promise<void> {
  for (const userData of SEED_USERS) {
    const hashedPassword = await bcrypt.hash(userData.password, 10);

    await prisma.user.upsert({
      where: { email: userData.email },
      update: {
        name: userData.name,
        password: hashedPassword,
        isActive: true,
        isVerified: true,
      },
      create: {
        name: userData.name,
        email: userData.email,
        password: hashedPassword,
        isActive: true,
        isVerified: true,
      },
    });
  }

  for (const reasonData of SEED_REPORT_REASONS) {
    await prisma.reportReason.upsert({
      where: { code: reasonData.code },
      update: {
        label: reasonData.label,
        description: reasonData.description,
        displayOrder: reasonData.displayOrder,
        isActive: true,
      },
      create: {
        code: reasonData.code,
        label: reasonData.label,
        description: reasonData.description,
        displayOrder: reasonData.displayOrder,
        isActive: true,
      },
    });
  }

  console.log(
    `Database seeded with ${SEED_USERS.length} users and ${SEED_REPORT_REASONS.length} report reasons.`
  );
}

if (
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1])
) {
  seed()
    .catch((error) => {
      console.error("Failed to seed database:", error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
