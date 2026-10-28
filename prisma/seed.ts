import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const pw = await bcrypt.hash("demo1234", 10);

  const uni = await prisma.university.upsert({
    where: { id: "uni-demo" },
    update: {},
    create: { id: "uni-demo", name: "Demo Universiteti" },
  });

  await prisma.user.upsert({
    where: { email: "admin@demo.uz" },
    update: {},
    create: { email: "admin@demo.uz", fullName: "Admin Demo", passwordHash: pw, role: "ADMIN", universityId: uni.id },
  });
  const teacher = await prisma.user.upsert({
    where: { email: "teacher@demo.uz" },
    update: {},
    create: { email: "teacher@demo.uz", fullName: "Nodir Qosimov (demo)", passwordHash: pw, role: "TEACHER", universityId: uni.id },
  });
  await prisma.user.upsert({
    where: { email: "student@demo.uz" },
    update: {},
    create: { email: "student@demo.uz", fullName: "Aziza Karimova (demo)", passwordHash: pw, role: "STUDENT", universityId: uni.id },
  });

  console.log("Seed completed. Demo accounts:");
  console.log("  admin@demo.uz / demo1234");
  console.log("  teacher@demo.uz / demo1234");
  console.log("  student@demo.uz / demo1234");
  console.log(`Teacher id: ${teacher.id}`);
}

main().finally(() => prisma.$disconnect());
