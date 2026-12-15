"use client";

import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Card } from "@/components/ui/card";
import { ArrowRight, Info, Activity, Droplets, GlassWater } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFormulaEngine } from "@/hooks/useFormulaEngine";
import { VariablesService } from "@/lib/variables-service";

const bmiData = [
    { name: "Bajo Peso", value: 18.5, color: "#3b82f6" }, // Blue
    { name: "Normal", value: 6.5, color: "#22c55e" },   // Green
    { name: "Sobrepeso", value: 5, color: "#eab308" },   // Yellow
    { name: "Obesidad I", value: 5, color: "#ec4899" },  // Pink
    { name: "Obesidad II", value: 5, color: "#f97316" }, // Orange
    { name: "Obesidad III", value: 10, color: "#ef4444" }, // Red
];

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";

const defaultColors = ["#3b82f6", "#22c55e", "#facc15", "#ec4899", "#f97316", "#ef4444", "#94a3b8"];

const fallbackBmiData = [
    { name: "Bajo Peso", value: 18.5, color: "#3b82f6" },
    { name: "Normal", value: 6.5, color: "#22c55e" },
    { name: "Sobrepeso", value: 5, color: "#eab308" },
    { name: "Obesidad I", value: 5, color: "#ec4899" },
    { name: "Obesidad II", value: 5, color: "#f97316" },
    { name: "Obesidad III", value: 10, color: "#ef4444" },
];

const fallbackGetBMIInfo = (imc: number) => {
    if (imc <= 0) return { category: "S/D", color: "#94a3b8", index: -1, min: 0, max: 1 };
    if (imc < 18.5) return { category: "Bajo Peso", color: "#3b82f6", index: 0, min: 10, max: 18.5 };
    if (imc < 25) return { category: "Normal", color: "#22c55e", index: 1, min: 18.5, max: 25 };
    if (imc < 30) return { category: "Sobrepeso", color: "#facc15", index: 2, min: 25, max: 30 };
    if (imc < 35) return { category: "Obesidad I", color: "#ec4899", index: 3, min: 30, max: 35 };
    if (imc < 40) return { category: "Obesidad II", color: "#f97316", index: 4, min: 35, max: 40 };
    return { category: "Obesidad III", color: "#ef4444", index: 5, min: 40, max: 50 };
};

export function BMIGauge({ patientId, previewData }: { patientId?: string; previewData?: any } = {}) {
    const [imcData, setImcData] = useState<any>(previewData || null);
    const [loading, setLoading] = useState(!previewData);
    const [shouldAnimate, setShouldAnimate] = useState(Boolean(previewData));
    const [activePatientId, setActivePatientId] = useState<string | null>(patientId || null);
    const [consumesCreatine, setConsumesCreatine] = useState<boolean>(Boolean(previewData?.consumesCreatine));

    useEffect(() => {
        if (!loading) {
            const timer = setTimeout(() => {
                setShouldAnimate(true);
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [loading]);
    const supabase = createClient();
    const { calculate } = useFormulaEngine();

    const fetchBMI = useCallback(async () => {
        try {
            let pData: any = null;
            if (patientId) {
                const { data } = await supabase
                    .from("patients")
                    .select("*")
                    .eq("id", patientId)
                    .single();
                pData = data;
            } else {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;

                const { data: profile } = await supabase.from("profiles").select("id").eq("user_id", user.id).single();
                if (!profile) return;

                const { data } = await supabase
                    .from("patients")
                    .select("*")
                    .eq("profile_id", profile.id)
                    .single();
                pData = data;
            }

            if (!pData) return;
            setActivePatientId(pData.id);

            const storageKey = `nuysa_creatine_${pData.id}`;
            let initialCreatine = false;
            if (typeof pData.consumes_creatine === "boolean") {
                initialCreatine = pData.consumes_creatine;
                if (typeof window !== "undefined") {
                    window.localStorage.setItem(storageKey, String(initialCreatine));
                }
            } else if (typeof window !== "undefined") {
                initialCreatine = window.localStorage.getItem(storageKey) === "true";
            }
            setConsumesCreatine(initialCreatine);

            const { data: wData } = await supabase
                .from("weight_records")
                .select("*")
                .eq("patient_id", pData.id)
                .order("date", { ascending: false })
                .order("created_at", { ascending: false });

            const latestRecord = wData && wData.length > 0 ? wData[0] : null;
            const h = parseFloat(latestRecord?.extra_data?.['TALLA'] || latestRecord?.extra_data?.['TALLA_CM'] || pData.height_cm?.toString() || "0");

            let weightValue = 0;
            let imcValue = 0;
            let startWeightValue = parseFloat(pData.current_weight?.toString() || "0");
            let findingsValue = "No hay una medición registrada.";
            let recommendationsValue = "No hay una medición registrada.";

            let idealWeightData: number | null = null;

            if (wData && wData.length > 0) {
                const latest = wData[0];
                weightValue = parseFloat(latest.weight?.toString() || "0");
                if (h > 0 && weightValue > 0) {
                    imcValue = parseFloat((weightValue / ((h / 100) * (h / 100))).toFixed(1));
                }
                findingsValue = (latest.extra_data && latest.extra_data['PRINCIPALES_HALLAZGOS']) || latest.clinical_findings || "No hay hallazgos para esta medición.";
                recommendationsValue = (latest.extra_data && latest.extra_data['RECOMENDACION_NUTRICIONAL']) || latest.nutritional_recommendations || "No hay recomendaciones para esta medición.";

                if (latest.extra_data && latest.extra_data['PESO_IDEAL']) {
                    idealWeightData = parseFloat(latest.extra_data['PESO_IDEAL']);
                }

                const oldest = wData[wData.length - 1];
                startWeightValue = parseFloat(oldest.weight?.toString() || startWeightValue.toString());
            } else {
                weightValue = startWeightValue;
                if (h > 0 && weightValue > 0) {
                    imcValue = parseFloat((weightValue / ((h / 100) * (h / 100))).toFixed(1));
                }
                findingsValue = "Evaluación inicial completada.";
                recommendationsValue = "Bienvenido a tu plan de nutrición.";
            }

            const [{ data: medHist }, allVars] = await Promise.all([
                supabase
                    .from("patient_medical_histories")
                    .select("nutritional_goal")
                    .eq("patient_id", pData.id)
                    .order("updated_at", { ascending: false })
                    .limit(1)
                    .maybeSingle(),
                VariablesService.getVariables().catch(() => [])
            ]);

            const nutritionalGoal: string = medHist?.nutritional_goal || "";
            const normalizedGoal = nutritionalGoal
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase();
            const goalMode: "superavit" | "deficit" =
                normalizedGoal.includes("aumento de la masa muscular") ||
                normalizedGoal.includes("aumento de masa muscular")
                    ? "superavit"
                    : "deficit";

            const diagVar = allVars.find((v: any) => v.code === "DIAGNOSTICO_IMC");
            const pesoIdealVar = allVars.find((v: any) => v.code === "PESO_IDEAL");
            const hidratacionVar = allVars.find((v: any) => v.code === "HIDRATACION");

            let age = 0;
            if (pData.date_of_birth) {
                const birthStr = pData.date_of_birth.includes('T') ? pData.date_of_birth : `${pData.date_of_birth}T12:00:00`;
                const birth = new Date(birthStr);
                if (!isNaN(birth.getTime())) {
                    const today = new Date();
                    age = today.getFullYear() - birth.getFullYear();
                    const m = today.getMonth() - birth.getMonth();
                    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
                        age--;
                    }
                }
            }

            let parsedExtra: Record<string, any> = {};
            if (latestRecord?.extra_data) {
                if (typeof latestRecord.extra_data === "string") {
                    try { parsedExtra = JSON.parse(latestRecord.extra_data); } catch { parsedExtra = {}; }
                } else {
                    parsedExtra = latestRecord.extra_data;
                }
            }
            const normalizedExtra: Record<string, any> = {};
            Object.keys(parsedExtra).forEach((k) => {
                normalizedExtra[k.toUpperCase()] = parsedExtra[k];
            });

            const commonInputs: Record<string, any> = {
                ...normalizedExtra,
                PESO_BASE: pData.current_weight != null ? Number(pData.current_weight) : 0,
                TALLA_BASE: h || 0,
                EDAD: age,
                GENERO_V: pData.gender === "masculino" || pData.gender === "M" ? 1 : (pData.gender === "femenino" || pData.gender === "F" ? 2 : 0),
                PESO: weightValue,
                PESO_ACTUAL: weightValue,
                TALLA: h,
                TALLA_CM: h,
                CINTURA: Number(latestRecord?.waist_circumference_cm || normalizedExtra["CINTURA"] || 0),
                GRASA: Number(latestRecord?.body_fat_percentage || normalizedExtra["GRASA"] || 0),
                IMC: imcValue
            };

            for (let pass = 0; pass < 3; pass++) {
                allVars.forEach((v: any) => {
                    if (v.is_calculated) {
                        const calc = calculate(v, { gender: pData.gender || "otro", age, inputs: commonInputs });
                        const key = (v.code || v.id || v.name || "").toUpperCase();
                        if (key && calc && typeof calc.result === "number" && !isNaN(calc.result)) {
                            commonInputs[key] = calc.result;
                        }
                    }
                });
            }

            const resolveGoalValue = (exactCodes: string[], nameKeywords: string[]): number | null => {
                const normalizeTxt = (s: string) =>
                    (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

                const upperCodes = exactCodes.map(c => c.toUpperCase());
                const targetVar =
                    allVars.find((v: any) => upperCodes.includes((v.code || "").toUpperCase())) ||
                    allVars.find((v: any) => {
                        const n = normalizeTxt(v.name || "");
                        return nameKeywords.every(kw => n.includes(kw));
                    });

                const candidates = [...upperCodes];
                if (targetVar?.code) candidates.unshift(String(targetVar.code).toUpperCase());

                for (const code of candidates) {
                    const rawExtra = normalizedExtra[code];
                    if (rawExtra !== undefined && rawExtra !== null && rawExtra !== "") {
                        const n = parseFloat(String(rawExtra).replace(",", "."));
                        if (Number.isFinite(n) && n > 0) return n;
                    }
                }

                for (const code of candidates) {
                    const computed = commonInputs[code];
                    if (typeof computed === "number" && Number.isFinite(computed) && computed > 0) {
                        return computed;
                    }
                }

                if (targetVar) {
                    const calc = calculate(targetVar, { gender: pData.gender || "otro", age, inputs: commonInputs });
                    if (calc && typeof calc.result === "number" && Number.isFinite(calc.result) && calc.result > 0) {
                        return calc.result;
                    }
                }
                return null;
            };

            const waistGoal = goalMode === "superavit"
                ? resolveGoalValue(["CINTURA_META_SUPERAVIT"], ["cintura", "superavit"])
                : resolveGoalValue(["CINTURA_META_DEFICIT"], ["cintura", "deficit"]);
            const fatGoal = goalMode === "superavit"
                ? resolveGoalValue(["GRASA_-_YUHASZ_(%)_SUPERAVIT"], ["grasa", "yuhasz", "superavit"])
                : resolveGoalValue(["GRASA_-_YUHASZ_(%)_DEFICIT"], ["grasa", "yuhasz", "deficit"]);
            const muscleGoal = goalMode === "superavit"
                ? resolveGoalValue(["MUSCULO_-_LEE_(%)_SUPERAVIT"], ["musculo", "lee", "superavit"])
                : resolveGoalValue(["MUSCULO_-_LEE_(%)_DEFICIT"], ["musculo", "lee", "deficit"]);

            let hydrationRawVal = 0;
            const extraHydration = parseFloat(
                String(normalizedExtra["HIDRATACION"] ?? "0").replace(',', '.')
            );
            if (!isNaN(extraHydration) && extraHydration > 0) {
                hydrationRawVal = extraHydration;
            } else if (hidratacionVar && hidratacionVar.variable_logic && hidratacionVar.variable_logic.length > 0) {
                const calc = calculate(hidratacionVar as any, {
                    gender: pData.gender,
                    age,
                    inputs: commonInputs
                });
                if (calc && !isNaN(calc.result) && calc.result > 0) {
                    hydrationRawVal = calc.result;
                }
            }
            if (hydrationRawVal <= 0 && weightValue > 0) {
                hydrationRawVal = weightValue * 35;
            }

            let hydrationMl = 0;
            if (hydrationRawVal > 0) {
                const mlValue = hydrationRawVal <= 20 ? hydrationRawVal * 1000 : hydrationRawVal;
                hydrationMl = Math.ceil(mlValue / 500) * 500;
            }

            if (idealWeightData === null && pesoIdealVar && pesoIdealVar.variable_logic && pesoIdealVar.variable_logic.length > 0) {
                const logic = pesoIdealVar.variable_logic.find((l: any) => l.condition_name === 'General' || l.type === 'default') || pesoIdealVar.variable_logic[0];
                if (logic && logic.tokens && logic.tokens.length > 0) {
                    try {
                        let formulaStr = "";
                        logic.tokens.forEach((t: any) => { formulaStr += t.value; });

                        // Parse custom variables to current values
                        formulaStr = formulaStr.replace(/PESO_ACTUAL/gi, weightValue.toString());
                        formulaStr = formulaStr.replace(/TALLA/gi, h.toString());
                        formulaStr = formulaStr.replace(/IMC/gi, imcValue.toString());

                        // Convert math power operator for JavaScript evaluation
                        formulaStr = formulaStr.replace(/\^/g, "**");

                        // Safely evaluate math expression
                        const calculatedIdeal = Function(`"use strict"; return (${formulaStr})`)();
                        if (calculatedIdeal && !isNaN(calculatedIdeal)) {
                            idealWeightData = parseFloat(Number(calculatedIdeal).toFixed(1));
                        }
                    } catch (e) {
                        console.error("Error evaluating ideal weight formula locally:", e);
                    }
                }
            }

            const idealWeight = idealWeightData !== null ? idealWeightData : (h > 0 ? parseFloat((22 * (h / 100) * (h / 100)).toFixed(1)) : 0);
            const targetWeight = Math.max(weightValue - 2, idealWeight);

            let dynamicSegments = fallbackBmiData;
            let dynamicInfo = fallbackGetBMIInfo(imcValue);

            if (diagVar && diagVar.variable_logic && diagVar.variable_logic.length > 0) {
                const logic = diagVar.variable_logic.find((l: any) => l.condition_name === 'General' || l.type === 'default') || diagVar.variable_logic[0];
                if (logic && logic.variable_ranges && logic.variable_ranges.length > 0) {
                    const sortedRanges = [...logic.variable_ranges].sort((a: any, b: any) => parseFloat(a.min) - parseFloat(b.min));

                    // Build dynamic segments for the pie chart
                    dynamicSegments = [];
                    let previousMin = 0; // Para el primer segmento, o usar el .min
                    sortedRanges.forEach((r: any, idx: number) => {
                        const min = parseFloat(r.min);
                        const max = parseFloat(r.max);
                        // Limitar la "anchura" visual del ultimo tramo grande (ej. 30 a 100) para que no rompa el pie chart
                        const isLast = idx === sortedRanges.length - 1;
                        let span = (max - min);
                        if (isLast && max > 50) span = 10;
                        if (idx === 0) span = max; // desde 0 hasta min

                        dynamicSegments.push({
                            name: r.label,
                            value: span > 0 ? span : 5,
                            color: r.color || defaultColors[idx % defaultColors.length]
                        });
                    });

                    // Build dynamic info
                    const matchedIndex = sortedRanges.findIndex((r: any) => imcValue >= parseFloat(r.min) && imcValue < parseFloat(r.max));
                    if (matchedIndex !== -1) {
                        const r = sortedRanges[matchedIndex];
                        dynamicInfo = {
                            category: r.label,
                            color: r.color || defaultColors[matchedIndex % defaultColors.length],
                            index: matchedIndex,
                            min: parseFloat(r.min),
                            max: parseFloat(r.max) >= 100 ? parseFloat(r.min) + 10 : parseFloat(r.max)
                        };
                    } else if (imcValue > 0) {
                        // Overflow on the right side
                        const lastR = sortedRanges[sortedRanges.length - 1];
                        dynamicInfo = {
                            category: lastR.label,
                            color: lastR.color || defaultColors[(sortedRanges.length - 1) % defaultColors.length],
                            index: sortedRanges.length - 1,
                            min: parseFloat(lastR.min),
                            max: parseFloat(lastR.max) >= 100 ? parseFloat(lastR.min) + 10 : parseFloat(lastR.max)
                        };
                    } else {
                        dynamicInfo = { category: "S/D", color: "#94a3b8", index: -1, min: 0, max: 1 };
                    }
                }
            }

            setImcData({
                currentIMC: imcValue,
                currentWeight: weightValue,
                initialWeight: startWeightValue,
                goalWeight: idealWeight,
                targetWeight: targetWeight,
                info: dynamicInfo,
                chartSegments: dynamicSegments,
                findings: findingsValue,
                recommendations: recommendationsValue,
                showWeight: pData.show_weight !== false,
                hydrationMl,
                nutritionalGoal,
                goalMode,
                waistGoal,
                fatGoal,
                muscleGoal
            });

        } catch (err) {
            console.error("Error fetching BMI:", err);
        } finally {
            setLoading(false);
        }
    }, [supabase, patientId]);

    useEffect(() => {
        if (previewData) {
            setImcData(previewData);
            setLoading(false);
            setShouldAnimate(true);
            setConsumesCreatine(Boolean(previewData.consumesCreatine));
            return;
        }
        fetchBMI();

        // 1. Supabase Realtime
        const channel = supabase
            .channel(`patient_bmi_realtime_${patientId || 'self'}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'patients' }, () => {
                console.log("Realtime: Patient basic info changed, refreshing BMI...");
                fetchBMI();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'weight_records' }, () => {
                console.log("Realtime: Weight records changed, refreshing BMI...");
                fetchBMI();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'patient_medical_histories' }, () => {
                fetchBMI();
            })
            .subscribe();

        // 2. Local Sync
        const globalSync = new BroadcastChannel('nutrigo_global_sync');
        globalSync.onmessage = () => fetchBMI();

        return () => {
            supabase.removeChannel(channel);
            globalSync.close();
        };
    }, [fetchBMI, supabase, patientId, previewData]);

    const handleToggleCreatine = async () => {
        const nextVal = !consumesCreatine;
        setConsumesCreatine(nextVal);
        if (previewData) return;
        const targetId = activePatientId || patientId;
        if (!targetId) return;

        if (typeof window !== "undefined") {
            window.localStorage.setItem(`nuysa_creatine_${targetId}`, String(nextVal));
        }

        try {
            const { error } = await supabase
                .from("patients")
                .update({ consumes_creatine: nextVal })
                .eq("id", targetId);
            if (error) {
                console.warn("Persistencia remota consumes_creatine no disponible aún (usando localStorage):", error.message);
            } else if (typeof BroadcastChannel !== "undefined") {
                const bc = new BroadcastChannel('nutrigo_global_sync');
                bc.postMessage('sync');
                bc.close();
            }
        } catch (err) {
            console.warn("Error guardando consumes_creatine en Supabase:", err);
        }
    };

    const {
        currentIMC,
        currentWeight,
        initialWeight,
        goalWeight,
        targetWeight,
        info,
        showWeight,
        hydrationMl,
        nutritionalGoal,
        goalMode,
        waistGoal,
        fatGoal,
        muscleGoal
    } = imcData || {
        currentIMC: 0,
        currentWeight: 0,
        initialWeight: 0,
        goalWeight: 0,
        targetWeight: 0,
        info: fallbackGetBMIInfo(0),
        showWeight: true,
        hydrationMl: 0,
        nutritionalGoal: "",
        goalMode: "deficit" as "deficit" | "superavit",
        waistGoal: null as number | null,
        fatGoal: null as number | null,
        muscleGoal: null as number | null
    };
    const progress = Math.min(Math.max((currentIMC - info.min) / (info.max - info.min), 0), 1);
    const progressPercent = Math.round(progress * 100);

    const internalData = [
        { value: progress, color: info.color },
        { value: 1 - progress, color: "transparent" }
    ];

    const effectiveHydrationMl = hydrationMl > 0 ? hydrationMl + (consumesCreatine ? 500 : 0) : 0;
    const hydrationLiters = effectiveHydrationMl > 0 ? (effectiveHydrationMl / 1000).toFixed(1) : "--";
    const bottles500 = effectiveHydrationMl > 0 ? Math.round(effectiveHydrationMl / 500) : 0;
    const glasses250 = effectiveHydrationMl > 0 ? Math.round(effectiveHydrationMl / 250) : 0;

    return (
        <div className="relative min-h-[500px] col-span-1 lg:col-span-2">
            {/* Skeleton Overlay */}
            <div
                className={cn(
                    "transition-opacity duration-1000 ease-in-out absolute inset-0 z-10 pointer-events-none",
                    loading ? "opacity-100" : "opacity-0"
                )}
            >
                <Card className="p-6 h-[500px] animate-pulse bg-white/5 border border-white/10 shadow-sm rounded-[2.5rem]" />
            </div>

            {/* Actual Content */}
            <div
                className={cn(
                    "transition-all duration-[2000ms] ease-out will-change-[opacity,transform]",
                    loading ? "opacity-0 translate-y-4" : "opacity-100 translate-y-0"
                )}
            >
                <Card className="p-6 border border-white/5 bg-nutri-panel shadow-sm overflow-hidden rounded-[2.5rem]">
                    <div className="flex flex-col md:flex-row gap-8 items-center">
                        {/* Left: Gauge */}
                        <div className="flex-1 flex flex-col items-center w-full">
                            <h3 className="text-lg font-tech font-bold text-white mb-6 self-start flex items-center gap-2">
                                <Activity className="h-7 w-7 text-nutri-brand" />
                                Índice de Masa Corporal (IMC)
                            </h3>

                            <div className="relative h-[220px] w-full max-w-[400px] mb-8">
                                <ResponsiveContainer width="100%" height="100%" className="pointer-events-none">
                                    {shouldAnimate ? (
                                        <PieChart>
                                            {/* Main Category Gauge */}
                                            <Pie
                                                data={imcData?.chartSegments || fallbackBmiData}
                                                cx="50%"
                                                cy="100%"
                                                startAngle={180}
                                                endAngle={0}
                                                innerRadius={135}
                                                outerRadius={175}
                                                paddingAngle={4}
                                                dataKey="value"
                                                stroke="none"
                                                animationDuration={1000}
                                                animationBegin={0}
                                                animationEasing="ease-in-out"
                                            >
                                                {(imcData?.chartSegments || fallbackBmiData).map((entry: any, index: number) => (
                                                    <Cell
                                                        key={`cell-${index}`}
                                                        fill={entry.color}
                                                        opacity={0.8}
                                                        stroke={info.index === index ? "#ffffff" : "none"}
                                                        strokeWidth={info.index === index ? 2 : 0}
                                                        className="transition-all duration-500"
                                                        style={{
                                                            filter: info.index === index ? `drop-shadow(0 0 12px ${entry.color}cc)` : 'none',
                                                            transform: info.index === index ? 'scale(1.05)' : 'scale(1)',
                                                            transformOrigin: 'center bottom'
                                                        }}
                                                    />
                                                ))}
                                            </Pie>

                                            {/* Internal Progress Arc */}
                                            <Pie
                                                data={internalData}
                                                cx="50%"
                                                cy="100%"
                                                startAngle={180}
                                                endAngle={0}
                                                innerRadius={105}
                                                outerRadius={125}
                                                paddingAngle={0}
                                                dataKey="value"
                                                stroke="none"
                                                cornerRadius={10}
                                                animationDuration={1000}
                                                animationBegin={500}
                                                animationEasing="ease-in-out"
                                            >
                                                <Cell fill={info.color} />
                                                <Cell fill="rgba(255,255,255,0.05)" />
                                            </Pie>
                                        </PieChart>
                                    ) : (
                                        <div />
                                    )}
                                </ResponsiveContainer>

                                {/* Internal Percentage Text */}
                                <div className="absolute top-[42%] left-1/2 -translate-x-1/2 text-center pointer-events-none z-10">
                                    <p className="text-xl font-tech font-black leading-none"
                                        style={{ color: info.color }}
                                    >
                                        {progressPercent}%
                                    </p>
                                </div>

                                <div className="absolute bottom-2 left-0 right-0 text-center pointer-events-none z-10 transition-all duration-500">
                                    <span className="text-4xl font-tech font-black text-white tracking-tighter">
                                        {currentIMC || "---"}
                                    </span>
                                    <p className="text-[14px] font-tech font-black tracking-[0.25em] uppercase mt-1 transition-all duration-500 truncate px-4"
                                        style={{ color: info.color }}
                                    >
                                        {info.category}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4 w-full bg-nutri-base/50 border border-white/5 p-5 rounded-3xl mt-4">
                                {showWeight && (
                                    <>
                                        <div className="col-span-2 flex flex-col gap-0.5">
                                            <p className="text-[14px] uppercase font-bold text-slate-500 tracking-wider">Peso Actual</p>
                                            <p className="text-xl font-tech font-black text-white tracking-tight">{currentWeight.toFixed(1)} <span className="text-xl font-semibold text-slate-500">kg</span></p>
                                        </div>
                                        <div className="flex flex-col gap-0.5 text-right">
                                            <p className="text-[14px] uppercase font-bold text-slate-500 tracking-wider">Estado</p>
                                            <p className="text-lg font-tech font-black tracking-tight"
                                                style={{ color: info.color }}>{info.category}</p>
                                        </div>
                                        <div className="border-t border-white/5 pt-3">
                                            <p className="text-[14px] font-bold text-slate-500 uppercase">Peso Inicial</p>
                                            <p className="text-xl font-tech font-bold text-white tracking-tight">{initialWeight.toFixed(1)} kg</p>
                                        </div>
                                        <div className="border-t border-white/5 pt-3 text-center">
                                            <p className="text-[14px] font-bold text-slate-500 uppercase">Peso Objetivo</p>
                                            <p className="text-xl font-tech font-bold text-white tracking-tight">{targetWeight.toFixed(1)} kg</p>
                                        </div>
                                        <div className="border-t border-white/5 pt-3 text-right">
                                            <p className="text-[14px] font-bold text-slate-500 uppercase">Peso Meta</p>
                                            <p className="text-xl font-tech font-bold text-nutri-brand tracking-tight">{goalWeight.toFixed(1)} kg</p>
                                        </div>
                                    </>
                                )}

                                {/* Objetivo Nutricional Seleccionado */}
                                <div className={cn("col-span-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2", showWeight && "border-t border-white/5 pt-3")}>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Objetivo Nutricional</p>
                                        <p className="text-xs sm:text-sm font-semibold text-slate-200 leading-snug mt-0.5">
                                            {nutritionalGoal || "No registrado en historia clínica"}
                                        </p>
                                    </div>
                                    <span
                                        className={cn(
                                            "inline-flex items-center w-fit shrink-0 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border",
                                            goalMode === "superavit"
                                                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                                : "bg-nutri-brand/15 text-nutri-brand border-nutri-brand/30"
                                        )}
                                    >
                                        Meta: {goalMode === "superavit" ? "Superávit" : "Déficit"}
                                    </span>
                                </div>

                                {/* 3 Metas según Déficit o Superávit */}
                                <div className="border-t border-white/5 pt-3 flex flex-col justify-between gap-1">
                                    <p className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase leading-tight">
                                        {goalMode === "superavit" ? "Cintura Meta Superávit" : "Cintura Meta Déficit"}
                                    </p>
                                    <p className="text-base sm:text-lg font-tech font-bold text-white tracking-tight">
                                        {waistGoal !== null ? `${Number(waistGoal.toFixed(2))} cm` : "—"}
                                    </p>
                                </div>
                                <div className="border-t border-white/5 pt-3 text-center flex flex-col justify-between gap-1">
                                    <p className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase leading-tight">
                                        Grasa Meta (%)
                                    </p>
                                    <p className="text-base sm:text-lg font-tech font-bold text-orange-400 tracking-tight">
                                        {fatGoal !== null ? `${Number(fatGoal.toFixed(2))}%` : "—"}
                                    </p>
                                </div>
                                <div className="border-t border-white/5 pt-3 text-right flex flex-col justify-between gap-1">
                                    <p className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase leading-tight">
                                        Músculo Meta (%)
                                    </p>
                                    <p className="text-base sm:text-lg font-tech font-bold text-emerald-400 tracking-tight">
                                        {muscleGoal !== null ? `${Number(muscleGoal.toFixed(2))}%` : "—"}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Right: Recommendations */}
                        <div className="flex-1 flex flex-col items-center gap-6 w-full max-w-md mx-auto lg:mx-0">
                            <div className="flex-1 space-y-4 w-full">
                                {/* Hydration Card */}
                                <div className="p-6 bg-nutri-base/40 border border-sky-500/20 rounded-[2.5rem] shadow-lg relative overflow-hidden group">
                                    <div className="absolute top-0 left-0 w-1.5 h-full bg-sky-400" />
                                    <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                                        <div className="flex items-center gap-2 text-white font-tech font-black text-xs uppercase tracking-widest">
                                            <Droplets className="h-5 w-5 text-sky-400" />
                                            <span>Hidratación Diaria</span>
                                        </div>
                                        <div className="flex items-center gap-3 ml-auto">
                                            <span className="text-xs sm:text-[13px] font-black uppercase tracking-wider text-slate-200">
                                                Consume creatina
                                            </span>
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={consumesCreatine}
                                                aria-label="Consume creatina"
                                                onClick={handleToggleCreatine}
                                                className={cn(
                                                    "relative inline-flex h-8 w-[68px] shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-sky-400/40",
                                                    consumesCreatine
                                                        ? "bg-sky-500 border-sky-400/50"
                                                        : "bg-slate-800 border-white/10"
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        "text-[11px] font-black uppercase tracking-tight transition-all duration-200 select-none",
                                                        consumesCreatine
                                                            ? "text-white pl-3 pr-8"
                                                            : "text-slate-300 pl-8 pr-2.5"
                                                    )}
                                                >
                                                    {consumesCreatine ? "SÍ" : "NO"}
                                                </span>
                                                <span
                                                    className={cn(
                                                        "pointer-events-none absolute top-[3px] left-0 rounded-full bg-white shadow transition-transform duration-200",
                                                        consumesCreatine ? "translate-x-[39px]" : "translate-x-[3px]"
                                                    )}
                                                    style={{ width: "24px", height: "24px" }}
                                                />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-center gap-4">
                                        <div className="h-14 w-14 rounded-2xl bg-sky-500/10 border border-sky-400/20 flex items-center justify-center shrink-0">
                                            <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                                <rect x="19" y="4" width="10" height="4" rx="1.5" fill="#38BDF8" />
                                                <path d="M20 8H28L30 13C32.5 14.5 34 17 34 20V39C34 41.7614 31.7614 44 29 44H19C16.2386 44 14 41.7614 14 39V20C14 17 15.5 14.5 18 13L20 8Z" stroke="#7DD3FC" strokeWidth="2" fill="#0EA5E9" fillOpacity="0.15" />
                                                <path d="M16 25C18.5 23.5 21.5 23.5 24 25C26.5 26.5 29.5 26.5 32 25V39C32 40.6569 30.6569 42 29 42H19C17.3431 42 16 40.6569 16 39V25Z" fill="#38BDF8" fillOpacity="0.75" />
                                                <path d="M19 20V36" stroke="#E0F2FE" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.6" />
                                            </svg>
                                        </div>
                                        <div className="space-y-1">
                                            <div className="flex items-baseline gap-2 flex-wrap">
                                                <span className="text-2xl sm:text-3xl font-tech font-black text-white tracking-tight">
                                                    {hydrationLiters} L
                                                </span>
                                                <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                                                    / día
                                                </span>
                                                {effectiveHydrationMl > 0 && (
                                                    <span className="text-xs text-slate-400 font-semibold">
                                                        ({effectiveHydrationMl} ml)
                                                    </span>
                                                )}
                                                {consumesCreatine && effectiveHydrationMl > 0 && (
                                                    <span className="text-[10px] font-black uppercase tracking-wider text-sky-300 bg-sky-500/15 border border-sky-400/25 px-2 py-0.5 rounded-full">
                                                        +500 ml creatina
                                                    </span>
                                                )}
                                            </div>
                                            {effectiveHydrationMl > 0 ? (
                                                <p className="text-xs sm:text-[13px] text-slate-300 leading-snug font-medium">
                                                    <GlassWater className="h-3.5 w-3.5 text-sky-400 inline mr-1.5 -mt-0.5" />
                                                    Equivalente a <span className="text-white font-bold">{bottles500}</span> {bottles500 === 1 ? "botella personal" : "botellas personales"} de 500 ml o <span className="text-white font-bold">{glasses250}</span> {glasses250 === 1 ? "vaso normal" : "vasos normales"} de 250 ml
                                                </p>
                                            ) : (
                                                <p className="text-xs sm:text-[13px] text-slate-400 italic leading-snug font-medium">
                                                    Registra tu peso para calcular tu hidratación diaria recomendada.
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Recommendation Box 1 */}
                                <div className="p-6 bg-nutri-base/30 border border-white/5 rounded-[2.5rem] shadow-sm relative overflow-hidden group">
                                    <div className="absolute top-0 left-0 w-1.5 h-full" style={{ backgroundColor: info.color }} />
                                    <div className="flex items-center gap-2 text-white font-tech font-black text-xs uppercase tracking-widest mb-4">
                                        <Info className="h-5 w-5" style={{ color: info.color }} />
                                        <span>Principales Hallazgos</span>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="p-4 bg-white/5 rounded-2xl border border-white/5 relative">
                                            <span className="text-4xl absolute -top-2 -left-1 opacity-20 text-slate-700 font-serif">"</span>
                                            <p className="text-[15px] text-slate-300 italic leading-relaxed font-medium relative z-10 px-2 whitespace-pre-wrap">
                                                {imcData?.findings || "Cargando hallazgos..."}
                                            </p>
                                            <span className="text-4xl absolute -bottom-6 -right-1 opacity-20 text-slate-700 font-serif">"</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Recommendation Box 2 */}
                                <div className="p-6 bg-nutri-base border border-nutri-brand/10 rounded-[2.5rem] shadow-xl relative overflow-hidden group">
                                    <div className="absolute top-0 left-0 w-1.5 h-full bg-nutri-brand" />
                                    <div className="flex items-center gap-2 text-white font-tech font-black text-xs uppercase tracking-widest mb-4">
                                        <Activity className="h-5 w-5 text-nutri-brand" />
                                        <span>Recomendación Nutricional</span>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="p-4 bg-white/5 rounded-2xl border border-white/5 relative">
                                            <span className="text-4xl absolute -top-2 -left-1 opacity-20 text-slate-700 font-serif">"</span>
                                            <p className="text-[15px] text-slate-400 italic leading-relaxed font-medium relative z-10 px-2 whitespace-pre-wrap">
                                                {imcData?.recommendations || "Cargando recomendaciones..."}
                                            </p>
                                            <span className="text-4xl absolute -bottom-6 -right-1 opacity-20 text-slate-700 font-serif">"</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </Card>
            </div>
        </div>
    );
}
