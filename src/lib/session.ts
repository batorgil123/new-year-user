/** Имэйл + нууц үгээр нэвтэрсэн session — localStorage-д 7 хоног хадгална */
export type PortalSession = {
  token: string;
  /** Токен дуусах хугацаа (Unix ms) */
  expiresAt: number;
  user: { id: string; name: string; email: string };
};

/** POST /auth/check хариу: шинэ хэрэглэгч нууц үг үүсгэнэ, бусад нь нууц үгээрээ нэвтэрнэ */
export type EmailCheck = { next: "register" | "login" };
