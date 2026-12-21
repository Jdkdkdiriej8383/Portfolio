export type Kind = "site" | "bot" | "repo";

export type Project = {
  id?: string;
  title: string;
  kind: Kind;
  summary: string;
  description: string;
  tags: string[];
  cover?: string;
  liveUrl?: string;
  repoUrl?: string;
  published: boolean;
  order?: number;
  views?: number;
  createdAt?: { seconds: number } | null;
  updatedAt?: { seconds: number } | null;
};

export const emptyProject: Project = {
  title: "",
  kind: "site",
  summary: "",
  description: "",
  tags: [],
  cover: "",
  liveUrl: "",
  repoUrl: "",
  published: false,
  order: 100,
  views: 0,
};

export const kindLabels: Record<Kind, string> = {
  site: "Сайт",
  bot: "Бот",
  repo: "Код",
};

export type PageType = "portfolio" | "about" | "contacts" | "analytics" | "custom";

export type SitePage = {
  id?: string;
  slug: string;
  title: string;
  type: PageType;
  body: string;
  email?: string;
  telegram?: string;
  github?: string;
  published: boolean;
  order: number;
  createdAt?: { seconds: number } | null;
  updatedAt?: { seconds: number } | null;
};

export const pageTypeLabels: Record<PageType, string> = {
  portfolio: "Портфолио",
  about: "Обо мне",
  contacts: "Контакты",
  analytics: "Аналитика",
  custom: "Своя страница",
};

export const emptyPage: SitePage = {
  slug: "",
  title: "",
  type: "custom",
  body: "",
  email: "",
  telegram: "",
  github: "",
  published: false,
  order: 100,
};

export type SiteBuildStatus = "pending" | "building" | "ready" | "error";

export type Site = {
  id?: string;
  title: string;
  slug: string;
  repoUrl: string;
  status: SiteBuildStatus;
  lastCommit?: string | null;
  lastError?: string | null;
  lastLog?: string | null;
  updatedAt?: unknown;
  createdAt?: unknown;
};

export const emptySite: Site = {
  title: "",
  slug: "",
  repoUrl: "",
  status: "pending",
  lastCommit: null,
  lastError: null,
  lastLog: null,
};
