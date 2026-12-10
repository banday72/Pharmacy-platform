import bcrypt from "bcryptjs";
import { PrescriptionClass, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type SeedMedicine = {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  prescriptionClass: PrescriptionClass;
};

const medicines: SeedMedicine[] = [
  { id: "seed-med-paracetamol-500", brandName: "Crocin", genericName: "Paracetamol", strength: "500 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-paracetamol-650", brandName: "Dolo", genericName: "Paracetamol", strength: "650 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-ibuprofen-400", brandName: "Brufen", genericName: "Ibuprofen", strength: "400 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-aspirin-325", brandName: "Disprin", genericName: "Aspirin", strength: "325 mg", dosageForm: "Dispersible Tablet", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-cetirizine-10", brandName: "Cetzine", genericName: "Cetirizine", strength: "10 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-levocetirizine-5", brandName: "Levocet", genericName: "Levocetirizine", strength: "5 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-loratadine-10", brandName: "Claritin", genericName: "Loratadine", strength: "10 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-omeprazole-20", brandName: "Omez", genericName: "Omeprazole", strength: "20 mg", dosageForm: "Capsule", prescriptionClass: PrescriptionClass.PHARMACY_ONLY },
  { id: "seed-med-pantoprazole-40", brandName: "Pan", genericName: "Pantoprazole", strength: "40 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PHARMACY_ONLY },
  { id: "seed-med-domperidone-10", brandName: "Domstal", genericName: "Domperidone", strength: "10 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PHARMACY_ONLY },
  { id: "seed-med-ors", brandName: "Electral", genericName: "Oral Rehydration Salts", strength: "21.8 g", dosageForm: "Powder", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-multivitamin", brandName: "Becosules", genericName: "Multivitamin", strength: "—", dosageForm: "Capsule", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-vitamin-d3", brandName: "Uprise D3", genericName: "Cholecalciferol", strength: "60000 IU", dosageForm: "Capsule", prescriptionClass: PrescriptionClass.OTC },
  { id: "seed-med-cough-syrup", brandName: "Ascoril", genericName: "Terbutaline + Bromhexine + Guaifenesin", strength: "100 ml", dosageForm: "Syrup", prescriptionClass: PrescriptionClass.PHARMACY_ONLY },
  { id: "seed-med-metformin-500", brandName: "Glycomet", genericName: "Metformin", strength: "500 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-glimepiride-1", brandName: "Amaryl", genericName: "Glimepiride", strength: "1 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-amlodipine-5", brandName: "Amlokind", genericName: "Amlodipine", strength: "5 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-atorvastatin-10", brandName: "Atorva", genericName: "Atorvastatin", strength: "10 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-losartan-50", brandName: "Losar", genericName: "Losartan", strength: "50 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-levothyroxine-50", brandName: "Thyronorm", genericName: "Levothyroxine", strength: "50 mcg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-amoxicillin-500", brandName: "Mox", genericName: "Amoxicillin", strength: "500 mg", dosageForm: "Capsule", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-amoxiclav-625", brandName: "Augmentin", genericName: "Amoxicillin + Clavulanic Acid", strength: "625 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-azithromycin-500", brandName: "Azithral", genericName: "Azithromycin", strength: "500 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-ciprofloxacin-500", brandName: "Ciplox", genericName: "Ciprofloxacin", strength: "500 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-metronidazole-400", brandName: "Flagyl", genericName: "Metronidazole", strength: "400 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-diclofenac-50", brandName: "Voveran", genericName: "Diclofenac", strength: "50 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-salbutamol-inhaler", brandName: "Asthalin", genericName: "Salbutamol", strength: "100 mcg", dosageForm: "Inhaler", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-montelukast-10", brandName: "Montair", genericName: "Montelukast", strength: "10 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-tramadol", brandName: "Ultracet", genericName: "Tramadol + Paracetamol", strength: "37.5/325 mg", dosageForm: "Tablet", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
  { id: "seed-med-insulin", brandName: "Huminsulin", genericName: "Human Insulin", strength: "100 IU/mL", dosageForm: "Injection", prescriptionClass: PrescriptionClass.PRESCRIPTION_ONLY },
];

async function seedCatalog() {
  for (const medicine of medicines) {
    await prisma.medicine.upsert({
      where: { id: medicine.id },
      update: {
        brandName: medicine.brandName,
        genericName: medicine.genericName,
        strength: medicine.strength,
        dosageForm: medicine.dosageForm,
        prescriptionClass: medicine.prescriptionClass,
        isVerified: true,
        isActive: true,
      },
      create: { ...medicine, isVerified: true, isActive: true },
    });
  }
  console.log(`Seeded ${medicines.length} verified medicines.`);
}

async function seedDemoPharmacy() {
  const email = (process.env.SEED_DEMO_EMAIL ?? "demo@medilink.local").toLowerCase();
  const password = process.env.SEED_DEMO_PASSWORD ?? "demo-password-123";
  const passwordHash = await bcrypt.hash(password, 12);

  const owner = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name: "Demo Pharmacy Owner", email, passwordHash },
  });

  const pharmacy = await prisma.pharmacy.upsert({
    where: { slug: "demo-pharmacy" },
    update: { status: "APPROVED" },
    create: {
      name: "Demo Wellness Pharmacy",
      slug: "demo-pharmacy",
      licenseNumber: "DEMO-LIC-0001",
      status: "APPROVED",
      phone: "+919000000001",
      email,
    },
  });

  const branch = await prisma.pharmacyBranch.upsert({
    where: { id: "seed-branch-demo" },
    update: { isActive: true, latitude: 12.9716, longitude: 77.5946 },
    create: {
      id: "seed-branch-demo",
      pharmacyId: pharmacy.id,
      name: "Demo Main Branch",
      address: "12 Market Road",
      city: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      phone: "+919000000001",
      latitude: 12.9716,
      longitude: 77.5946,
      isActive: true,
    },
  });

  await prisma.membership.upsert({
    where: { userId_pharmacyId: { userId: owner.id, pharmacyId: pharmacy.id } },
    update: { role: "OWNER", isActive: true },
    create: { userId: owner.id, pharmacyId: pharmacy.id, role: "OWNER" },
  });

  const verifiedAt = new Date();
  let stocked = 0;
  for (const [index, medicine] of medicines.entries()) {
    if (index % 3 === 2) continue;
    const quantity = 20 + (index % 5) * 15;
    const price = 15 + (index % 10) * 6;
    await prisma.inventory.upsert({
      where: { branchId_medicineId: { branchId: branch.id, medicineId: medicine.id } },
      update: {
        quantityOnHand: quantity,
        quantityReserved: 0,
        quantityAvailable: quantity,
        price,
        lastVerifiedAt: verifiedAt,
      },
      create: {
        branchId: branch.id,
        medicineId: medicine.id,
        quantityOnHand: quantity,
        quantityReserved: 0,
        quantityAvailable: quantity,
        price,
        lastVerifiedAt: verifiedAt,
      },
    });
    stocked += 1;
  }
  console.log(`Demo pharmacy ready (${stocked} medicines). Login: ${email} / ${password}`);
}

async function main() {
  await seedCatalog();
  if (process.env.SEED_DEMO === "1") {
    await seedDemoPharmacy();
  } else {
    console.log("Skipped demo pharmacy (set SEED_DEMO=1 to include it).");
  }
}

main()
  .catch((error) => {
    console.error("Seeding failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
