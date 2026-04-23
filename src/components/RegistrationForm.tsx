import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface RegistrationFormProps {
  eventId: string;
  eventTitle: string;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const RegistrationForm = ({ eventTitle, open, onClose, onSuccess }: RegistrationFormProps) => {
  const { user } = useAuth();
  const [form, setForm] = useState({ display_name: "", course: "", ra: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !user) return;

    const loadProfile = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name, course, ra")
        .eq("user_id", user.id)
        .single();

      if (data) {
        setForm({
          display_name: data.display_name || "",
          course: data.course || "",
          ra: data.ra || "",
        });
      }
    };

    loadProfile();
  }, [open, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!form.display_name.trim() || !form.course.trim() || !form.ra.trim()) {
      toast.error("Preencha todos os campos obrigatórios.");
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: form.display_name.trim(),
        course: form.course.trim(),
        ra: form.ra.trim(),
      })
      .eq("user_id", user.id);

    setSaving(false);

    if (error) {
      toast.error("Erro ao confirmar seus dados.");
      return;
    }

    onSuccess();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-lg">Confirmar inscrição</DialogTitle>
          <DialogDescription className="text-sm">
            Revise seus dados antes de concluir a inscrição em <strong>{eventTitle}</strong>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          <div className="space-y-2">
            <Label>Nome completo *</Label>
            <Input
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              placeholder="Seu nome completo"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Curso *</Label>
            <Input
              value={form.course}
              onChange={(e) => setForm({ ...form, course: e.target.value })}
              placeholder="Ex: Engenharia de Computação"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>RA *</Label>
            <Input
              value={form.ra}
              onChange={(e) => setForm({ ...form, ra: e.target.value })}
              placeholder="Ex: 123456"
              required
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Concluir
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegistrationForm;
