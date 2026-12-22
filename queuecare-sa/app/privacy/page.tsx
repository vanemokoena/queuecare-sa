import { AuthCard } from "@/components/auth";

export default function Privacy() {
  const parts = [
    ["What we collect", "Your name, cellphone number, email address, appointment times and queue history. We do not collect medical records, diagnoses or ID numbers."],
    ["Why", "To book appointments, manage the queue and send you messages about your visit."],
    ["Who sees it", "Staff of the clinic you visit and the service providers that host the system and deliver SMS. Public screens show queue numbers only."],
    ["Your rights", "Under POPIA you may access, correct or delete your information and object to messages. Signed-in patients can do this under Settings. You may also complain to the Information Regulator."],
    ["Contact", "Contact the clinic you visit to reach its Information Officer."],
  ];
  return (
    <AuthCard title="Privacy notice">
      <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Template: each practice must have this reviewed and add its Information Officer before going live.</p>
      {parts.map(([h, t]) => <section key={h} className="mb-3"><h2 className="text-sm font-bold">{h}</h2><p className="text-sm text-muted">{t}</p></section>)}
    </AuthCard>
  );
}
