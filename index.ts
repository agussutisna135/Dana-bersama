import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { PrismaClient, SaleStatus, CommissionStatus } from "@prisma/client";
import { z } from "zod";
import crypto from "node:crypto";

const app = express();
const prisma = new PrismaClient();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") ?? "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

const saleSchema = z.object({
  sellerId: z.string().min(1),
  customerAlias: z.string().min(2),
  customerPhone: z.string().min(8),
  evidenceNote: z.string().max(1000).optional()
});
const payoutSchema = z.object({
  memberId: z.string().min(1),
  amount: z.number().int().positive(),
  method: z.enum(["BANK", "EWALLET"]),
  destination: z.string().min(5).max(160)
});

app.get("/health", (_req, res) => res.json({ ok: true, app: "DANA BERSAMA API" }));

app.get("/api/dashboard", async (_req, res) => {
  const [members, submitted, approved, commissionRows, paid] = await Promise.all([
    prisma.member.count(),
    prisma.sale.count({ where: { status: "SUBMITTED" } }),
    prisma.sale.count({ where: { status: "APPROVED" } }),
    prisma.commission.aggregate({ _sum: { amount: true }, where: { status: { in: ["APPROVED", "PAID", "HELD"] } } }),
    prisma.commission.aggregate({ _sum: { amount: true }, where: { status: "PAID" } })
  ]);
  res.json({ members, submittedSales: submitted, approvedSales: approved, commissionRecorded: commissionRows._sum.amount ?? 0, commissionPaid: paid._sum.amount ?? 0 });
});

app.get("/api/members", async (_req, res) => {
  const rows = await prisma.member.findMany({ select: { id: true, memberCode: true, fullName: true, email: true, role: true, sponsorId: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 200 });
  res.json(rows);
});

app.post("/api/members", async (req, res) => {
  const schema = z.object({ fullName: z.string().min(2), email: z.string().email(), phone: z.string().optional(), sponsorCode: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  try {
    const sponsor = parsed.data.sponsorCode ? await prisma.member.findUnique({ where: { memberCode: parsed.data.sponsorCode } }) : null;
    const member = await prisma.member.create({ data: {
      memberCode: "DB-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
      fullName: parsed.data.fullName, email: parsed.data.email, phone: parsed.data.phone, sponsorId: sponsor?.id
    }, select: { id: true, memberCode: true, fullName: true, email: true } });
    await prisma.auditLog.create({ data: { action: "MEMBER_REGISTERED", entity: "Member", entityId: member.id } });
    res.status(201).json(member);
  } catch { res.status(409).json({ error: "Email sudah digunakan atau data tidak valid." }); }
});

app.get("/api/sales", async (_req, res) => {
  const rows = await prisma.sale.findMany({ include: { seller: { select: { fullName: true, memberCode: true } } }, orderBy: { createdAt: "desc" }, take: 300 });
  res.json(rows);
});

app.post("/api/sales", async (req, res) => {
  const parsed = saleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const seller = await prisma.member.findUnique({ where: { id: parsed.data.sellerId } });
  if (!seller) return res.status(404).json({ error: "Anggota tidak ditemukan." });
  const sale = await prisma.sale.create({ data: { reference: "SALE-" + crypto.randomBytes(4).toString("hex").toUpperCase(), ...parsed.data } });
  await prisma.auditLog.create({ data: { action: "SALE_SUBMITTED", entity: "Sale", entityId: sale.id } });
  res.status(201).json(sale);
});

// Persetujuan manual admin. Komisi sponsor bertingkat dibuat HELD sampai legal/kontrak disahkan.
app.post("/api/admin/sales/:id/approve", async (req, res) => {
  const sale = await prisma.sale.findUnique({ where: { id: req.params.id }, include: { seller: { include: { sponsor: { include: { sponsor: true } } } } } });
  if (!sale) return res.status(404).json({ error: "Penjualan tidak ditemukan." });
  if (sale.status !== SaleStatus.SUBMITTED) return res.status(409).json({ error: "Status penjualan bukan menunggu verifikasi." });
  const contractEnabled = (await prisma.setting.findUnique({ where: { key: "tiered_commission_contract_approved" } }))?.value === "true";
  const recurringEnabled = (await prisma.setting.findUnique({ where: { key: "recurring_commission_contract_approved" } }))?.value === "true";
  const period = new Date().toISOString().slice(0, 7);
  const allocations: { memberId: string; level: number; amount: number }[] = [{ memberId: sale.sellerId, level: 1, amount: 6000 }];
  if (contractEnabled && sale.seller.sponsor) {
    allocations.push({ memberId: sale.seller.sponsor.id, level: 2, amount: 1500 });
    if (sale.seller.sponsor.sponsor) allocations.push({ memberId: sale.seller.sponsor.sponsor.id, level: 3, amount: 500 });
  }
  const result = await prisma.$transaction(async tx => {
    const updated = await tx.sale.update({ where: { id: sale.id }, data: { status: "APPROVED", approvedAt: new Date() } });
    for (const a of allocations) await tx.commission.create({ data: { saleId: sale.id, beneficiaryId: a.memberId, level: a.level, amount: a.amount, period, recurring: false, status: contractEnabled ? "PENDING" : "HELD" } });
    await tx.auditLog.create({ data: { action: "SALE_APPROVED", entity: "Sale", entityId: sale.id, detail: `tiered=${contractEnabled}; recurring=${recurringEnabled}` } });
    return updated;
  });
  res.json({ sale: result, tieredCommissionEnabled: contractEnabled, recurringEnabled, message: contractEnabled ? "Penjualan disetujui; komisi menunggu rekonsiliasi dana perusahaan." : "Penjualan disetujui; komisi sponsor ditahan sampai persetujuan kontrak. Komisi langsung juga menunggu rekonsiliasi." });
});

app.get("/api/commissions", async (req, res) => {
  const memberId = String(req.query.memberId || "");
  const rows = await prisma.commission.findMany({ where: memberId ? { beneficiaryId: memberId } : {}, include: { beneficiary: { select: { fullName: true, memberCode: true } }, sale: { select: { reference: true, packageName: true, status: true } } }, orderBy: { createdAt: "desc" }, take: 500 });
  res.json(rows);
});

app.post("/api/payouts", async (req, res) => {
  const parsed = payoutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const payout = await prisma.payout.create({ data: parsed.data });
  await prisma.auditLog.create({ data: { action: "PAYOUT_REQUESTED", entity: "Payout", entityId: payout.id } });
  res.status(201).json(payout);
});

app.post("/api/admin/company-remittance", async (req, res) => {
  const schema = z.object({ period: z.string().regex(/^\d{4}-\d{2}$/), amount: z.number().int().positive(), receivedAt: z.string(), reference: z.string().optional(), evidenceNote: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const remittance = await prisma.companyRemittance.create({ data: { ...parsed.data, receivedAt: new Date(parsed.data.receivedAt) } });
  await prisma.auditLog.create({ data: { action: "COMPANY_REMITTANCE_RECORDED", entity: "CompanyRemittance", entityId: remittance.id } });
  res.status(201).json(remittance);
});

app.get("/api/admin/settings", async (_req, res) => {
  const settings = await prisma.setting.findMany();
  res.json(settings);
});

// Endpoint ini wajib diproteksi autentikasi + role admin sebelum produksi.
app.put("/api/admin/settings/:key", async (req, res) => {
  const allowed = ["tiered_commission_contract_approved", "recurring_commission_contract_approved"];
  if (!allowed.includes(req.params.key) || !["true", "false"].includes(req.body.value)) return res.status(400).json({ error: "Pengaturan tidak valid." });
  const setting = await prisma.setting.upsert({ where: { key: req.params.key }, update: { value: req.body.value }, create: { key: req.params.key, value: req.body.value } });
  await prisma.auditLog.create({ data: { action: "SETTING_CHANGED", entity: "Setting", entityId: setting.key, detail: setting.value } });
  res.json(setting);
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`DANA BERSAMA API berjalan di :${port}`));
