import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Loading, Toaster } from "./components/ui";
import { Login } from "./pages/Login";
import { AuthProvider, useAuth } from "./state/auth";
import { ThemeProvider } from "./state/theme";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Chat = lazy(() => import("./pages/Chat"));
const Courses = lazy(() => import("./pages/Courses"));
const CourseDetail = lazy(() => import("./pages/CourseDetail"));
const Roadmap = lazy(() => import("./pages/Roadmap"));
const Daily = lazy(() => import("./pages/Daily"));
const LessonView = lazy(() => import("./pages/LessonView"));
const Notes = lazy(() => import("./pages/Notes"));
const Exercises = lazy(() => import("./pages/Exercises"));
const Vocabulary = lazy(() => import("./pages/Vocabulary"));
const Flashcards = lazy(() => import("./pages/Flashcards"));
const Exams = lazy(() => import("./pages/Exams"));
const Projects = lazy(() => import("./pages/Projects"));
const Certificates = lazy(() => import("./pages/Certificates"));
const Agents = lazy(() => import("./pages/Agents"));
const Memory = lazy(() => import("./pages/Memory"));
const Stats = lazy(() => import("./pages/Stats"));
const ArchivePage = lazy(() => import("./pages/Archive"));
const SettingsPage = lazy(() => import("./pages/Settings"));

function Gate() {
  const { ready, session } = useAuth();
  if (!ready) return <Loading label="Sessiya yoxlanılır…" />;
  if (!session) return <Login />;
  return (
    <Suspense fallback={<div className="p-6"><Loading /></div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="chat/:id?" element={<Chat />} />
          <Route path="courses" element={<Courses />} />
          <Route path="courses/:id" element={<CourseDetail />} />
          <Route path="roadmap" element={<Roadmap />} />
          <Route path="daily" element={<Daily />} />
          <Route path="lesson/:id" element={<LessonView />} />
          <Route path="notes" element={<Notes />} />
          <Route path="exercises" element={<Exercises />} />
          <Route path="vocabulary" element={<Vocabulary />} />
          <Route path="flashcards" element={<Flashcards />} />
          <Route path="exams" element={<Exams />} />
          <Route path="projects" element={<Projects />} />
          <Route path="certificates" element={<Certificates />} />
          <Route path="agents" element={<Agents />} />
          <Route path="memory" element={<Memory />} />
          <Route path="stats" element={<Stats />} />
          <Route path="archive" element={<ArchivePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Gate />
          <Toaster />
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
