// Deco My Tree — backend API-тай тохирсон төрлүүд (contract: ./README.md)

export type OrnamentKind = "bauble" | "star" | "bell" | "gift" | "candy" | "snow";

export type Ornament = {
  id: string;
  kind: OrnamentKind;
  /** Нэрээ нуусан бол null */
  authorName: string | null;
  /** Зөвхөн модны эзэнд ирнэ — бусдад undefined */
  message?: string;
  createdAt: string;
};

export type Tree = {
  owner: { id: string; name: string };
  ornaments: Ornament[];
  /** Нэвтэрсэн хүний энэ модонд өлгөсөн чимэглэл (байхгүй бол null) */
  myOrnamentId: string | null;
};

export type Person = { id: string; name: string; email: string; ornamentCount: number };

export type NewOrnament = { kind: OrnamentKind; message: string; anonymous: boolean };
