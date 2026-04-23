import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

const ADMIN_EMAIL = "amanda_silvasoares@hotmail.com";

export function useAdmin() {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    setIsAdmin(user.email?.toLowerCase() === ADMIN_EMAIL);
    setLoading(false);
  }, [user]);

  return { isAdmin, loading };
}
