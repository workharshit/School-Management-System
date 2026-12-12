export interface NewsArticle {
  slug: string;
  title: string;
  date: string;
  category: string;
  author: string;
  summary: string;
  content: string;
}

// No static placeholder or fabricated news; all announcements are managed live by SuperAdmin in /admin/cms.
export const newsArticles: NewsArticle[] = [];
