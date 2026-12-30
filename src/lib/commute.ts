/**
 * Calculadora de deslocamento determinística (sem API externa de mapas).
 * Entradas explícitas do usuário; velocidades/custos são premissas editáveis,
 * nunca apresentados como trânsito ou tarifa em tempo real.
 */
export type CommuteMode = "car" | "motorcycle" | "transit" | "bike" | "walk";

export const COMMUTE_MODE_LABELS: Record<CommuteMode, string> = {
  car: "Carro",
  motorcycle: "Moto",
  transit: "Transporte público",
  bike: "Bicicleta",
  walk: "A pé",
};

/** Velocidade média urbana assumida (km/h) — premissa, ajustável na UI. */
export const DEFAULT_SPEED_KMH: Record<CommuteMode, number> = {
  car: 28,
  motorcycle: 35,
  transit: 20,
  bike: 15,
  walk: 5,
};

export interface Coordinates {
  lat: number;
  lng: number;
}

export function isValidCoordinates(c: Coordinates): boolean {
  return (
    Number.isFinite(c.lat) &&
    Number.isFinite(c.lng) &&
    Math.abs(c.lat) <= 90 &&
    Math.abs(c.lng) <= 180
  );
}

/** Distância em linha reta (Haversine). Rota real tende a ser maior. */
export function haversineKm(a: Coordinates, b: Coordinates): number {
  if (!isValidCoordinates(a) || !isValidCoordinates(b)) throw new Error("Coordenadas inválidas.");
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export interface CommuteInput {
  /** Distância de ida em km (informada ou derivada de coordenadas). */
  oneWayKm: number;
  mode: CommuteMode;
  /** Dias presenciais por semana (0–7). Remoto = 0. */
  daysPerWeek: number;
  speedKmh?: number | undefined;
  /** Fator rota/linha-reta aplicado só quando a distância veio de coordenadas. */
  routeFactor?: number | undefined;
  /** Transporte público: tarifa por trecho (R$). */
  farePerTripBRL?: number | undefined;
  /** Veículo próprio: consumo km/L e preço do combustível R$/L. */
  fuelKmPerLiter?: number | undefined;
  fuelPriceBRL?: number | undefined;
  /** Custo fixo diário extra (estacionamento/pedágio), R$. */
  dailyExtraBRL?: number | undefined;
  /** Salário mensal bruto opcional p/ estimar custo como % do salário. */
  monthlySalaryBRL?: number | undefined;
}

export interface CommuteEstimate {
  oneWayKm: number;
  roundTripKm: number;
  oneWayMinutes: number;
  dailyMinutes: number;
  weeklyMinutes: number;
  monthlyMinutes: number;
  dailyCostBRL: number;
  monthlyCostBRL: number;
  yearlyCostBRL: number;
  costPercentOfSalary: number | null;
  classification: "remoto" | "curto" | "moderado" | "longo" | "muito_longo";
  assumptions: string[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function estimateCommute(input: CommuteInput): CommuteEstimate {
  const days = Math.min(7, Math.max(0, input.daysPerWeek));
  const routeFactor = input.routeFactor ?? 1;
  const oneWayKm = Math.max(0, input.oneWayKm) * routeFactor;
  const speed =
    input.speedKmh && input.speedKmh > 0 ? input.speedKmh : DEFAULT_SPEED_KMH[input.mode];
  const oneWayMinutes = oneWayKm === 0 ? 0 : (oneWayKm / speed) * 60;
  const dailyMinutes = oneWayMinutes * 2;
  const weeksPerMonth = 52 / 12;

  let dailyCost = Math.max(0, input.dailyExtraBRL ?? 0);
  const assumptions: string[] = [
    `Velocidade média assumida: ${speed} km/h (${COMMUTE_MODE_LABELS[input.mode]}).`,
    "Sem trânsito em tempo real: é uma estimativa determinística a partir das suas entradas.",
  ];
  if (routeFactor !== 1)
    assumptions.push(
      `Distância em linha reta multiplicada por ${routeFactor} para aproximar a rota.`,
    );
  if (input.mode === "transit" && input.farePerTripBRL != null) {
    dailyCost += Math.max(0, input.farePerTripBRL) * 2;
    assumptions.push(`Tarifa informada: R$ ${input.farePerTripBRL.toFixed(2)} por trecho.`);
  }
  if (
    (input.mode === "car" || input.mode === "motorcycle") &&
    input.fuelKmPerLiter &&
    input.fuelPriceBRL
  ) {
    dailyCost += ((oneWayKm * 2) / input.fuelKmPerLiter) * input.fuelPriceBRL;
    assumptions.push(
      `Combustível: ${input.fuelKmPerLiter} km/L a R$ ${input.fuelPriceBRL.toFixed(2)}/L (sem manutenção/depreciação).`,
    );
  }
  if (days === 0) dailyCost = 0;

  const monthlyCost = dailyCost * days * weeksPerMonth;
  const classification: CommuteEstimate["classification"] =
    days === 0 || oneWayKm === 0
      ? "remoto"
      : oneWayMinutes <= 20
        ? "curto"
        : oneWayMinutes <= 40
          ? "moderado"
          : oneWayMinutes <= 60
            ? "longo"
            : "muito_longo";

  return {
    oneWayKm: round2(oneWayKm),
    roundTripKm: round2(oneWayKm * 2),
    oneWayMinutes: Math.round(oneWayMinutes),
    dailyMinutes: Math.round(dailyMinutes),
    weeklyMinutes: Math.round(dailyMinutes * days),
    monthlyMinutes: Math.round(dailyMinutes * days * weeksPerMonth),
    dailyCostBRL: round2(days === 0 ? 0 : dailyCost),
    monthlyCostBRL: round2(monthlyCost),
    yearlyCostBRL: round2(monthlyCost * 12),
    costPercentOfSalary:
      input.monthlySalaryBRL && input.monthlySalaryBRL > 0
        ? round2((monthlyCost / input.monthlySalaryBRL) * 100)
        : null,
    classification,
    assumptions,
  };
}
