import { Archive, Award, BarChart3, BookOpen, Bot, Brain, CalendarDays, ClipboardCheck, FileText, FolderKanban, GraduationCap, Languages, Layers, LayoutDashboard, MessageSquare, PlayCircle, Settings, type LucideIcon } from "lucide-react";

export interface NavItem { path: string; az: string; en: string; icon: LucideIcon }
export const NAV: NavItem[] = [
  { path: "/", az: "Ana panel", en: "Dashboard", icon: LayoutDashboard },
  { path: "/chat", az: "AI Chat", en: "AI Chat", icon: MessageSquare },
  { path: "/courses", az: "Kurslar", en: "Courses", icon: GraduationCap },
  { path: "/roadmap", az: "Təhsil planı", en: "Roadmap", icon: CalendarDays },
  { path: "/daily", az: "Gündəlik dərslər", en: "Daily lessons", icon: PlayCircle },
  { path: "/notes", az: "Konspektlər", en: "Notes", icon: FileText },
  { path: "/exercises", az: "Praktiki tapşırıqlar", en: "Exercises", icon: ClipboardCheck },
  { path: "/vocabulary", az: "EN–AZ sözlük", en: "Vocabulary", icon: Languages },
  { path: "/flashcards", az: "Flashcards", en: "Flashcards", icon: Layers },
  { path: "/exams", az: "İmtahanlar", en: "Exams", icon: BookOpen },
  { path: "/projects", az: "Layihələr", en: "Projects", icon: FolderKanban },
  { path: "/certificates", az: "Sertifikatlar", en: "Certificates", icon: Award },
  { path: "/agents", az: "AI agentləri", en: "AI agents", icon: Bot },
  { path: "/memory", az: "Ortaq yaddaş", en: "Shared memory", icon: Brain },
  { path: "/stats", az: "Statistika", en: "Statistics", icon: BarChart3 },
  { path: "/archive", az: "Arxiv", en: "Archive", icon: Archive },
  { path: "/settings", az: "Ayarlar", en: "Settings", icon: Settings },
];
