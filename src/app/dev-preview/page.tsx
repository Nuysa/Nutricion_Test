"use client";

import { BMIGauge } from "@/components/dashboard/paciente/bmi-gauge";

const SEGMENTS = [
    { name: "Bajo Peso", value: 18.5, color: "#3898a8" },
    { name: "Normal", value: 6.5, color: "#7cb342" },
    { name: "Sobrepeso", value: 5, color: "#d4a017" },
    { name: "Obesidad I", value: 5, color: "#9b4668" },
    { name: "Obesidad II", value: 5, color: "#d96b18" },
    { name: "Obesidad III", value: 10, color: "#c83e32" },
];

export default function DevPreviewPage() {
    if (process.env.NODE_ENV !== "development") {
        return null;
    }

    const deficitPreview = {
        currentIMC: 23.1,
        currentWeight: 62.1,
        initialWeight: 70.3,
        targetWeight: 60.5,
        goalWeight: 60.5,
        info: { category: "Normal", color: "#84cc16", index: 1, min: 18.5, max: 25 },
        chartSegments: SEGMENTS,
        findings: "No hay hallazgos para esta medición.",
        recommendations: "No hay recomendaciones para esta medición.",
        showWeight: true,
        hydrationMl: 2500,
        consumesCreatine: false,
        nutritionalGoal: "Reducir grasa corporal, peso y medidas",
        goalMode: "deficit" as const,
        waistGoal: 72.5,
        fatGoal: 20.4,
        muscleGoal: 39.8,
    };

    const superavitPreview = {
        currentIMC: 22.8,
        currentWeight: 72.0,
        initialWeight: 68.5,
        targetWeight: 74.0,
        goalWeight: 75.0,
        info: { category: "Normal", color: "#84cc16", index: 1, min: 18.5, max: 25 },
        chartSegments: SEGMENTS,
        findings: "Buen progreso en ganancia de masa muscular.",
        recommendations: "Mantener superávit calórico controlado y consumo proteico.",
        showWeight: true,
        hydrationMl: 3000,
        consumesCreatine: true,
        nutritionalGoal: "Aumento de la masa muscular",
        goalMode: "superavit" as const,
        waistGoal: 76,
        fatGoal: 16.5,
        muscleGoal: 44.2,
    };

    return (
        <main className="min-h-screen bg-[#0B1120] text-white p-4 sm:p-8">
            <div className="max-w-6xl mx-auto space-y-8">
                <div className="border-b border-white/10 pb-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-nutri-brand">
                        Test Visual Real (localhost:4000)
                    </p>
                    <h1 className="text-xl sm:text-2xl font-tech font-black text-white">
                        Componente Real BMIGauge — Déficit y Superávit
                    </h1>
                </div>

                <section className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-widest text-nutri-brand">
                        Caso 1 · Historia Clínica: &quot;Reducir grasa corporal, peso y medidas&quot; → Meta: Déficit
                    </p>
                    <BMIGauge previewData={deficitPreview} />
                </section>

                <section className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                        Caso 2 · Historia Clínica: &quot;Aumento de la masa muscular&quot; → Meta: Superávit (Creatina SÍ)
                    </p>
                    <BMIGauge previewData={superavitPreview} />
                </section>
            </div>
        </main>
    );
}