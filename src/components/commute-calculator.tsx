import { useMemo, useState } from "react";
import { Car, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COMMUTE_MODE_LABELS, estimateCommute, type CommuteMode } from "@/lib/commute";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Calculadora local/determinística: nada sai do navegador. */
export function CommuteCalculator({ defaultDaysPerWeek = 5 }: { defaultDaysPerWeek?: number }) {
  const [km, setKm] = useState("10");
  const [mode, setMode] = useState<CommuteMode>("transit");
  const [days, setDays] = useState(String(defaultDaysPerWeek));
  const [fare, setFare] = useState("5");
  const [fuelKmL, setFuelKmL] = useState("12");
  const [fuelPrice, setFuelPrice] = useState("6");
  const [salary, setSalary] = useState("");

  const est = useMemo(
    () =>
      estimateCommute({
        oneWayKm: Number(km.replace(",", ".")) || 0,
        mode,
        daysPerWeek: Number(days) || 0,
        farePerTripBRL: Number(fare.replace(",", ".")) || undefined,
        fuelKmPerLiter: Number(fuelKmL.replace(",", ".")) || undefined,
        fuelPriceBRL: Number(fuelPrice.replace(",", ".")) || undefined,
        monthlySalaryBRL: Number(salary.replace(",", ".")) || undefined,
      }),
    [km, mode, days, fare, fuelKmL, fuelPrice, salary],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Car className="h-4 w-4 text-primary" aria-hidden /> Quanto custa esse deslocamento?
        </CardTitle>
        <CardDescription>
          Estimativa determinística com as suas premissas — sem trânsito em tempo real e sem enviar
          dados.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="commute-km">Distância de ida (km)</Label>
            <Input
              id="commute-km"
              inputMode="decimal"
              value={km}
              onChange={(e) => setKm(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Transporte</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as CommuteMode)}>
              <SelectTrigger aria-label="Transporte">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(COMMUTE_MODE_LABELS) as CommuteMode[]).map((m) => (
                  <SelectItem key={m} value={m}>
                    {COMMUTE_MODE_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="commute-days">Dias presenciais/semana</Label>
            <Input
              id="commute-days"
              inputMode="numeric"
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
          </div>
          {mode === "transit" && (
            <div className="space-y-1.5">
              <Label htmlFor="commute-fare">Tarifa por trecho (R$)</Label>
              <Input
                id="commute-fare"
                inputMode="decimal"
                value={fare}
                onChange={(e) => setFare(e.target.value)}
              />
            </div>
          )}
          {(mode === "car" || mode === "motorcycle") && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="commute-kml">Consumo (km/L)</Label>
                <Input
                  id="commute-kml"
                  inputMode="decimal"
                  value={fuelKmL}
                  onChange={(e) => setFuelKmL(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="commute-fuel">Combustível (R$/L)</Label>
                <Input
                  id="commute-fuel"
                  inputMode="decimal"
                  value={fuelPrice}
                  onChange={(e) => setFuelPrice(e.target.value)}
                />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="commute-salary">Salário mensal (opcional)</Label>
            <Input
              id="commute-salary"
              inputMode="decimal"
              placeholder="Ex.: 3500"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-3 rounded-md border bg-secondary/40 p-4 text-sm sm:grid-cols-4">
          <p>
            Ida: <strong>{est.oneWayMinutes} min</strong>
          </p>
          <p>
            Por mês:{" "}
            <strong>
              {Math.floor(est.monthlyMinutes / 60)}h
              {String(est.monthlyMinutes % 60).padStart(2, "0")}
            </strong>
          </p>
          <p>
            Custo/mês: <strong>{brl(est.monthlyCostBRL)}</strong>
          </p>
          <p>
            {est.costPercentOfSalary != null ? (
              <>
                Do salário: <strong>{est.costPercentOfSalary}%</strong>
              </>
            ) : (
              <>
                Custo/ano: <strong>{brl(est.yearlyCostBRL)}</strong>
              </>
            )}
          </p>
        </div>
        <p className="flex gap-1.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {est.assumptions.join(" ")}
        </p>
      </CardContent>
    </Card>
  );
}
