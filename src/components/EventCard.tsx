import { FacensEvent, categoryLabels, categoryColors } from "@/data/events";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarDays, MapPin, Clock, Users } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface EventCardProps {
  event: FacensEvent;
  onSelect: (event: FacensEvent) => void;
  index: number;
}

const EventCard = ({ event, onSelect, index }: EventCardProps) => {
  const spotsPercent = ((event.spots - event.spotsRemaining) / event.spots) * 100;
  const dayOfWeek = format(parseISO(event.date), "EEE", { locale: ptBR });
  const dateFormatted = format(parseISO(event.date), "dd MMM", { locale: ptBR });
  const isSoldOut = event.spotsRemaining <= 0;
  const isAlmostFull = !isSoldOut && event.spotsRemaining <= 5;

  return (
    <Card
      className="group cursor-pointer overflow-hidden border-border/70 bg-card shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md animate-fade-in"
      style={{ animationDelay: `${index * 80}ms` }}
      onClick={() => onSelect(event)}
    >
      <div className="relative h-36 overflow-hidden">
        <img
          src={event.image}
          alt={event.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/placeholder.svg";
          }}
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <Badge className={`${categoryColors[event.category]} border px-2.5 py-1 text-[11px] font-semibold shadow-sm`}>
            {categoryLabels[event.category]}
          </Badge>
          {(isSoldOut || isAlmostFull) && (
            <Badge variant="outline" className="bg-white/90 text-[11px]">
              {isSoldOut ? "Esgotado" : "Últimas vagas"}
            </Badge>
          )}
        </div>

        <div className="absolute right-3 top-3 rounded-xl bg-card/95 px-2 py-1 text-center shadow-sm">
          <p className="text-[10px] font-semibold uppercase text-muted-foreground">{dayOfWeek}</p>
          <p className="font-display text-base font-bold text-foreground">{dateFormatted.split(" ")[0]}</p>
        </div>
      </div>

      <CardContent className="space-y-3 p-4">
        <h3 className="line-clamp-2 font-display font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
          {event.title}
        </h3>

        <div className="space-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3 w-3 shrink-0" />
            <span>{event.time}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{event.location}</span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Users className="h-3 w-3 shrink-0" />
            {isSoldOut ? "Sem vagas" : `${event.spotsRemaining} vagas`}
          </span>
          <span className="text-primary">Ver detalhes</span>
        </div>
      </CardContent>
    </Card>
  );
};

export default EventCard;
