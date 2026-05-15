import { ClinicSetup } from "@/components/setup/clinic";
import { MedicineSetup } from "@/components/setup/medicine";
import { TreatmentSetup } from "@/components/setup/treatment";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type MedicineItem = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  unit: string;
  timesPerDay: string;
  updatedAt: string;
};

type TreatmentItem = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  updatedAt: string;
};

type ClinicDetails = {
  id: number;
  doctorname: string;
  docqualification: string;
  hname: string;
  tagline: string;
  address: string;
  phone: string;
};

export function SetupPageContent({
  medicines,
  treatments,
  clinic,
}: {
  medicines: MedicineItem[];
  treatments: TreatmentItem[];
  clinic: ClinicDetails | null;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm backdrop-blur md:p-6">
      <Tabs defaultValue="medicine">
        <TabsList>
          <TabsTrigger value="medicine">Medicine</TabsTrigger>
          <TabsTrigger value="treatment">Treatment</TabsTrigger>
          <TabsTrigger value="clinic">Clinic</TabsTrigger>
        </TabsList>

        <TabsContent value="medicine" className="mt-4">
          <MedicineSetup medicines={medicines} />
        </TabsContent>

        <TabsContent value="treatment" className="mt-4">
          <TreatmentSetup treatments={treatments} />
        </TabsContent>

        <TabsContent value="clinic" className="mt-4">
          <ClinicSetup clinic={clinic} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
