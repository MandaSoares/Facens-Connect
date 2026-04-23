import { FacensEvent, categoryLabels, categoryColors } from "@/data/events";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, MapPin, Clock, Users } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface FeaturedEventProps {
  event: FacensEvent;
  onSelect: (event: FacensEvent) => void;
}

const FeaturedEvent = ({ event, onSelect }: FeaturedEventProps) => {
  const dateFormatted = format(parseISO(event.date), "EEE, dd 'de' MMM", { locale: ptBR });
  const isSoldOut = event.spotsRemaining <= 0;

  return (
    <div
      className="group relative cursor-pointer overflow-hidden rounded-3xl border border-border/60 shadow-sm"
      onClick={() => onSelect(event)}
    >
      {/* Background Image */}
      <div className="relative h-64 sm:h-80">
        <img
          src={event.image}
          alt={event.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/placeholder.svg";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/90 via-foreground/40 to-transparent" />
      </div>

      {/* Content */}
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
        <div className="mb-3 flex items-center gap-2">
          <Badge className={`${categoryColors[event.category]} border-0 px-2.5 py-1 text-xs font-semibold shadow-sm`}>
            {categoryLabels[event.category]}
          </Badge>
          <Badge variant="secondary" className="border-none bg-primary/90 text-primary-foreground text-xs shadow-sm">
            ⭐ Destaque
          </Badge>
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-bold text-primary-foreground mb-2 leading-tight">
          {event.title}
        </h2>

        <div className="flex flex-wrap items-center gap-3 text-primary-foreground/80 text-sm mb-4">
          <span className="flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />
            {dateFormatted}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {event.time}
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {event.location}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-primary-foreground/80">
            <Users className="h-3.5 w-3.5" />
            <span>{isSoldOut ? "Sem vagas" : `${event.spotsRemaining} vagas disponíveis`}</span>
          </div>
          <Button size="sm" className="rounded-full shadow-lg">
            {isSoldOut ? "Esgotado" : "Ver evento"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default FeaturedEvent;
