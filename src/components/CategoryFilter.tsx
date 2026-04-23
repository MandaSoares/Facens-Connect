import { EventCategory, categoryLabels } from "@/data/events";
import { Button } from "@/components/ui/button";
import { Sparkles, BookOpen, Mic, Code2, Palette, Trophy, GraduationCap, Dumbbell } from "lucide-react";

interface CategoryFilterProps {
  selectedCategory: EventCategory | "all";
  onCategoryChange: (category: EventCategory | "all") => void;
}

const categoryIcons: Record<"all" | EventCategory, React.ReactNode> = {
  all: <Sparkles className="h-4 w-4" />,
  workshop: <Code2 className="h-4 w-4" />,
  palestra: <Mic className="h-4 w-4" />,
  hackathon: <BookOpen className="h-4 w-4" />,
  cultural: <Palette className="h-4 w-4" />,
  esportivo: <Trophy className="h-4 w-4" />,
  academico: <GraduationCap className="h-4 w-4" />,
  atletica: <Dumbbell className="h-4 w-4" />,
};

const CategoryFilter = ({ selectedCategory, onCategoryChange }: CategoryFilterProps) => {
  const categories: Array<EventCategory | "all"> = ["all", "workshop", "palestra", "hackathon", "cultural", "esportivo", "academico", "atletica"];

  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
      {categories.map((cat) => (
        <Button
          key={cat}
          variant={selectedCategory === cat ? "default" : "outline"}
          size="sm"
          onClick={() => onCategoryChange(cat)}
          className={`shrink-0 rounded-full gap-1.5 transition-all ${
            selectedCategory === cat
              ? "shadow-md"
              : "bg-card hover:bg-muted"
          }`}
        >
          {categoryIcons[cat]}
          {cat === "all" ? "Todos" : categoryLabels[cat]}
        </Button>
      ))}
    </div>
  );
};

export default CategoryFilter;
