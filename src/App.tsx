import { useState, useMemo, useEffect } from "react";
import { Network, Plus, Search, Server, Router, Wifi, Shield, Activity, Trash2, Pencil, MapPin, Signal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type DeviceType = "Router" | "Switch" | "Access Point" | "Firewall" | "Server";
type DeviceStatus = "Activo" | "Inactivo" | "Mantenimiento";

interface Device {
  id: string;
  name: string;
  type: DeviceType;
  ip: string;
  mac: string;
  location: string;
  status: DeviceStatus;
  model: string;
  notes: string;
}

const TYPE_META: Record<DeviceType, { icon: typeof Router; chip: string; ring: string }> = {
  Router: { icon: Router, chip: "bg-teal-100 text-teal-700", ring: "ring-teal-200" },
  Switch: { icon: Network, chip: "bg-indigo-100 text-indigo-700", ring: "ring-indigo-200" },
  "Access Point": { icon: Wifi, chip: "bg-amber-100 text-amber-700", ring: "ring-amber-200" },
  Firewall: { icon: Shield, chip: "bg-rose-100 text-rose-700", ring: "ring-rose-200" },
  Server: { icon: Server, chip: "bg-emerald-100 text-emerald-700", ring: "ring-emerald-200" },
};

const STATUS_META: Record<DeviceStatus, string> = {
  Activo: "bg-emerald-500",
  Inactivo: "bg-slate-400",
  Mantenimiento: "bg-amber-500",
};

const initialDevices: Device[] = [
  { id: "1", name: "Core-RTR-01", type: "Router", ip: "10.0.0.1", mac: "A4:5E:60:1B:22:01", location: "Datacenter - Rack A1", status: "Activo", model: "Cisco ISR 4331", notes: "Router principal de borde." },
  { id: "2", name: "SW-Distribucion-02", type: "Switch", ip: "10.0.0.12", mac: "A4:5E:60:1B:22:12", location: "Datacenter - Rack A2", status: "Activo", model: "Cisco Catalyst 2960X", notes: "48 puertos Gigabit." },
  { id: "3", name: "AP-Piso3-Recepcion", type: "Access Point", ip: "10.0.20.45", mac: "B8:27:EB:44:9C:31", location: "Piso 3 - Recepción", status: "Activo", model: "Ubiquiti U6-Pro", notes: "Cobertura WiFi invitados." },
  { id: "4", name: "FW-Perimetro", type: "Firewall", ip: "10.0.0.254", mac: "00:1B:44:11:3A:B7", location: "Datacenter - Rack A1", status: "Mantenimiento", model: "Fortinet FortiGate 100F", notes: "Actualización de firmware pendiente." },
  { id: "5", name: "SRV-Backup", type: "Server", ip: "10.0.30.8", mac: "3C:52:82:0F:AA:19", location: "Datacenter - Rack B3", status: "Activo", model: "Dell PowerEdge R740", notes: "Servidor de respaldos nocturnos." },
  { id: "6", name: "AP-Almacen", type: "Access Point", ip: "10.0.20.61", mac: "B8:27:EB:44:9C:88", location: "Almacén - Zona C", status: "Inactivo", model: "TP-Link EAP245", notes: "Sin energía desde el corte." },
];

const emptyForm: Omit<Device, "id"> = {
  name: "",
  type: "Router",
  ip: "",
  mac: "",
  location: "",
  status: "Activo",
  model: "",
  notes: "",
};

const STORAGE_KEY = "netinventory:devices:v1";

function loadDevices(): Device[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as Device[];
    }
  } catch {
    // si falla la lectura, se usan los datos de ejemplo
  }
  return initialDevices;
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(36).slice(2);
}

export default function App() {
  const [devices, setDevices] = useState<Device[]>(loadDevices);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Device, "id">>(emptyForm);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(devices));
    } catch {
      // almacenamiento no disponible
    }
  }, [devices]);

  const filtered = useMemo(() => {
    return devices.filter((d) => {
      const q = query.toLowerCase();
      const matchesQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.ip.includes(q) ||
        d.mac.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q);
      const matchesType = typeFilter === "all" || d.type === typeFilter;
      const matchesStatus = statusFilter === "all" || d.status === statusFilter;
      return matchesQuery && matchesType && matchesStatus;
    });
  }, [devices, query, typeFilter, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: devices.length,
      activos: devices.filter((d) => d.status === "Activo").length,
      mantenimiento: devices.filter((d) => d.status === "Mantenimiento").length,
      inactivos: devices.filter((d) => d.status === "Inactivo").length,
    };
  }, [devices]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (device: Device) => {
    setEditingId(device.id);
    const { id, ...rest } = device;
    setForm(rest);
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!form.name.trim() || !form.ip.trim()) return;
    if (editingId) {
      setDevices((prev) => prev.map((d) => (d.id === editingId ? { ...form, id: editingId } : d)));
    } else {
      setDevices((prev) => [{ ...form, id: newId() }, ...prev]);
    }
    setDialogOpen(false);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("¿Eliminar este dispositivo del inventario?")) return;
    setDevices((prev) => prev.filter((d) => d.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-gradient-to-r from-teal-900 via-teal-800 to-emerald-800 text-white">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-400/20 ring-1 ring-teal-300/40">
                <Network className="h-6 w-6 text-teal-200" />
              </div>
              <div>
                <h1 className="font-serif text-3xl font-bold tracking-tight">NetInventory</h1>
                <p className="text-sm text-teal-100/80">Inventario de infraestructura de red</p>
              </div>
            </div>
            <Button
              onClick={openCreate}
              className="bg-teal-400 text-teal-950 hover:bg-teal-300 shadow-md"
            >
              <Plus className="mr-2 h-4 w-4" />
              Nuevo dispositivo
            </Button>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatChip label="Total" value={stats.total} tone="bg-white/10 text-white" />
            <StatChip label="Activos" value={stats.activos} tone="bg-emerald-400/20 text-emerald-100" />
            <StatChip label="Mantenimiento" value={stats.mantenimiento} tone="bg-amber-400/20 text-amber-100" />
            <StatChip label="Inactivos" value={stats.inactivos} tone="bg-rose-400/20 text-rose-100" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, IP, MAC o ubicación..."
              className="pl-9"
            />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los tipos</SelectItem>
              {(Object.keys(TYPE_META) as DeviceType[]).map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="Activo">Activo</SelectItem>
              <SelectItem value="Inactivo">Inactivo</SelectItem>
              <SelectItem value="Mantenimiento">Mantenimiento</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
              <Activity className="h-6 w-6 text-slate-400" />
            </div>
            <p className="mt-4 font-medium text-slate-700">No se encontraron dispositivos</p>
            <p className="mt-1 text-sm text-slate-500">Ajusta los filtros o agrega un nuevo equipo.</p>
            <Button onClick={openCreate} variant="outline" className="mt-4">
              <Plus className="mr-2 h-4 w-4" /> Agregar dispositivo
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((device) => {
              const meta = TYPE_META[device.type];
              const Icon = meta.icon;
              return (
                <Card
                  key={device.id}
                  className={cn(
                    "group relative overflow-hidden rounded-2xl border-slate-200 shadow-sm transition hover:shadow-md hover:ring-2",
                    meta.ring
                  )}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", meta.chip)}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <CardTitle className="text-base font-semibold leading-tight">{device.name}</CardTitle>
                          <p className="text-xs text-muted-foreground">{device.type}</p>
                        </div>
                      </div>
                      <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", STATUS_META[device.status])} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="rounded-xl bg-slate-50 p-3 font-mono text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">IP</span>
                        <span className="font-semibold text-slate-800">{device.ip}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-slate-500">MAC</span>
                        <span className="text-xs text-slate-600">{device.mac || "—"}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      <span className="truncate">{device.location || "Sin ubicación"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Signal className="h-4 w-4 text-slate-400" />
                      <span className="truncate">{device.model || "Modelo no especificado"}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <Badge variant="secondary" className="rounded-full text-xs">
                        {device.status}
                      </Badge>
                      <div className="flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(device)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => handleDelete(device.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar dispositivo" : "Nuevo dispositivo"}</DialogTitle>
            <DialogDescription>
              Registra los datos del equipo de red en el inventario.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="name">Nombre del equipo</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ej. Core-RTR-01"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as DeviceType })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(TYPE_META) as DeviceType[]).map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Estado</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as DeviceStatus })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Activo">Activo</SelectItem>
                    <SelectItem value="Inactivo">Inactivo</SelectItem>
                    <SelectItem value="Mantenimiento">Mantenimiento</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ip">Dirección IP</Label>
                <Input
                  id="ip"
                  value={form.ip}
                  onChange={(e) => setForm({ ...form, ip: e.target.value })}
                  placeholder="10.0.0.1"
                  className="font-mono"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="mac">Dirección MAC</Label>
                <Input
                  id="mac"
                  value={form.mac}
                  onChange={(e) => setForm({ ...form, mac: e.target.value })}
                  placeholder="AA:BB:CC:DD:EE:FF"
                  className="font-mono"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="location">Ubicación</Label>
              <Input
                id="location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Datacenter - Rack A1"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="model">Modelo</Label>
              <Input
                id="model"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="Cisco Catalyst 2960X"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="notes">Notas</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Observaciones del equipo..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleSave}
              disabled={!form.name.trim() || !form.ip.trim()}
              className="bg-teal-700 hover:bg-teal-800"
            >
              {editingId ? "Guardar cambios" : "Agregar al inventario"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatChip({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={cn("rounded-xl px-4 py-3 ring-1 ring-white/10 backdrop-blur", tone)}>
      <p className="text-2xl font-bold leading-none">{value}</p>
      <p className="mt-1 text-xs uppercase tracking-wide opacity-80">{label}</p>
    </div>
  );
}