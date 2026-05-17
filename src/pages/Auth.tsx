import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Calendar, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [accountType, setAccountType] = useState<"student" | "staff">("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [course, setCourse] = useState("");
  const [ra, setRa] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        await signIn(email, password);
        toast.success("Login realizado com sucesso!");
        navigate("/");
      } else {
        await signUp(email, password, displayName, accountType, course, accountType === "student" ? ra : "FUNC");
        try {
          await signIn(email, password);
          toast.success("Conta criada com sucesso!");
          navigate("/");
        } catch {
          toast.success("Conta criada com sucesso! Você já pode entrar.");
          setIsLogin(true);
        }
      }
    } catch (error: any) {
      toast.error(error.message || "Erro ao processar sua solicitação.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      toast.error("Digite seu email para redefinir a senha.");
      return;
    }

    setResettingPassword(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth`,
    });
    setResettingPassword(false);

    if (error) {
      toast.error("Não foi possível enviar o link de recuperação.");
    } else {
      toast.success("Enviamos as instruções para redefinir sua senha no email informado.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-5">
        <Button variant="ghost" onClick={() => navigate("/")} className="gap-2 text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Button>

        <div className="flex items-center justify-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary">
            <Calendar className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">FACENS Connect</h1>
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Acesso ao campus</p>
          </div>
        </div>

        <Card className="border-border/70 shadow-sm">
          <CardHeader className="space-y-4 text-center">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
              <Button type="button" variant={isLogin ? "default" : "ghost"} className="rounded-xl" onClick={() => setIsLogin(true)}>
                Entrar
              </Button>
              <Button type="button" variant={!isLogin ? "default" : "ghost"} className="rounded-xl" onClick={() => setIsLogin(false)}>
                Cadastrar
              </Button>
            </div>
            <div>
              <CardTitle className="font-display">{isLogin ? "Acesse sua conta" : "Crie sua conta"}</CardTitle>
              <CardDescription>
                {isLogin
                  ? "Entre para acompanhar os eventos do campus."
                  : "Cadastre-se como estudante ou funcionário para usar o FACENS Connect."}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <>
                  <div className="space-y-2">
                    <Label>Tipo de acesso</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant={accountType === "student" ? "default" : "outline"}
                        className="rounded-xl"
                        onClick={() => setAccountType("student")}
                      >
                        Estudante
                      </Button>
                      <Button
                        type="button"
                        variant={accountType === "staff" ? "default" : "outline"}
                        className="rounded-xl"
                        onClick={() => setAccountType("staff")}
                      >
                        Funcionário
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Funcionários podem visualizar os eventos, locais e horários, mas não realizar inscrições.
                    </p>
                  </div>

                  <div className="relative">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Nome completo"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>

                  <Input
                    placeholder={accountType === "student" ? "Curso" : "Setor ou departamento"}
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    required
                  />

                  {accountType === "student" && (
                    <Input
                      placeholder="RA"
                      value={ra}
                      onChange={(e) => setRa(e.target.value)}
                      required
                    />
                  )}
                </>
              )}

              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>

              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10"
                  minLength={6}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>

              <Button type="submit" className="w-full rounded-full" disabled={loading}>
                {loading ? "Processando..." : isLogin ? "Entrar" : "Cadastrar"}
              </Button>

              {isLogin && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-sm text-primary"
                  onClick={handleForgotPassword}
                  disabled={resettingPassword}
                >
                  {resettingPassword ? "Enviando..." : "Esqueci minha senha"}
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Auth;
