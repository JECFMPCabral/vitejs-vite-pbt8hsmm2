// src/components/CalendarView.tsx
import { useEffect, useState, useCallback } from "react";
import { Calendar, dateFnsLocalizer, View } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { pt } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { supabase, Schedule, ScheduleShift } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales: { pt },
});

interface CalEvent {
  id: number;
  title: string;
  start: Date;
  end: Date;
  color: string;
  resource: ScheduleShift;
}

export default function CalendarView() {
  const { user, profile, isAdmin } = useAuth();
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selectedSchedule, setSelectedSchedule] = useState<number | "all">("all");
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>("month");
  const [date, setDate] = useState(new Date());

  useEffect(() => {
    fetchSchedules();
  }, [profile?.team_id]);

  useEffect(() => {
    fetchEvents();
  }, [selectedSchedule, profile?.team_id, user?.id]);

  async function fetchSchedules() {
    if (!profile?.team_id) return;
    const { data } = await supabase
      .from("schedules")
      .select("id, title, status")
      .eq("team_id", profile.team_id)
      .in("status", ["published", "draft"])
      .order("start_date", { ascending: false });
    setSchedules((data as Schedule[]) ?? []);
  }

  async function fetchEvents() {
    if (!profile?.team_id) return;
    setLoading(true);

    try {
      let query = supabase
        .from("schedule_shifts")
        .select(`
          id, schedule_id, worker_id, shift_date, notes,
          workers!inner(id, name, team_id),
          shift_types(id, name, start_time, end_time, color, is_night_shift)
        `);

      // Workers veem apenas os seus turnos
      if (!isAdmin) {
        // Precisamos de ligar worker ao user via email
        const { data: workerData } = await supabase
          .from("workers")
          .select("id")
          .eq("team_id", profile.team_id)
          .eq("email", profile.email)
          .single();

        if (workerData) {
          query = query.eq("worker_id", workerData.id);
        }
      } else {
        // Admin filtra por team via workers
        query = query.eq("workers.team_id", profile.team_id);
      }

      if (selectedSchedule !== "all") {
        query = query.eq("schedule_id", selectedSchedule);
      }

      const { data, error } = await query.order("shift_date");
      if (error) throw error;

      const mapped: CalEvent[] = (data ?? []).map((s: any) => {
        const st = s.shift_types;
        const dateStr = s.shift_date;
        const startH = st?.start_time ?? "08:00";
        const endH = st?.end_time ?? "16:00";

        const start = new Date(`${dateStr}T${startH}`);
        let end = new Date(`${dateStr}T${endH}`);
        // Turno noturno: fim no dia seguinte
        if (end <= start) end.setDate(end.getDate() + 1);

        return {
          id: s.id,
          title: isAdmin
            ? `${s.workers?.name ?? "?"} — ${st?.name ?? "?"}`
            : (st?.name ?? "Turno"),
          start,
          end,
          color: st?.color ?? "#6366f1",
          resource: s as ScheduleShift,
        };
      });

      setEvents(mapped);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar turnos");
    } finally {
      setLoading(false);
    }
  }

  const eventStyleGetter = useCallback((event: CalEvent) => ({
    style: {
      backgroundColor: event.color + "cc",
      borderLeft: `3px solid ${event.color}`,
      color: "#fff",
      fontSize: "11px",
      borderRadius: "4px",
    },
  }), []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Calendário de Turnos</h1>
          <p className="text-slate-500 text-sm mt-1">
            {isAdmin ? "Vista global da equipa" : "Os seus turnos"}
          </p>
        </div>
        <div className="flex gap-3">
          <select
            className="input w-auto"
            value={selectedSchedule}
            onChange={(e) =>
              setSelectedSchedule(e.target.value === "all" ? "all" : Number(e.target.value))
            }
          >
            <option value="all">Todas as escalas</option>
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card py-20 text-center text-slate-500 animate-pulse">
          A carregar turnos…
        </div>
      ) : (
        <div className="card p-4" style={{ height: "620px" }}>
          <Calendar
            localizer={localizer}
            events={events}
            startAccessor="start"
            endAccessor="end"
            view={view}
            onView={(v) => setView(v)}
            date={date}
            onNavigate={(d) => setDate(d)}
            eventPropGetter={eventStyleGetter}
            culture="pt"
            messages={{
              next: "Próximo",
              previous: "Anterior",
              today: "Hoje",
              month: "Mês",
              week: "Semana",
              day: "Dia",
              agenda: "Agenda",
              noEventsInRange: "Sem turnos neste período.",
            }}
            popup
          />
        </div>
      )}

      <div className="text-xs text-slate-600">
        {events.length} turnos carregados
        {!isAdmin && " — apenas os seus turnos são visíveis"}
      </div>
    </div>
  );
}
