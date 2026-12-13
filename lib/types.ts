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
