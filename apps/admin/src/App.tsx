import { NavLink, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth-context";
import { AlertsPage } from "./pages/AlertsPage";
import { AuthCallbackPage } from "./pages/AuthCallbackPage";
import { CollectionEditorPage } from "./pages/CollectionEditorPage";
import { CollectionsPage } from "./pages/CollectionsPage";
import { ContentTypesPage } from "./pages/ContentTypesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LiveBlogPage } from "./pages/LiveBlogPage";
import { LoginPage } from "./pages/LoginPage";
import { MediaPage } from "./pages/MediaPage";
import { StaffPage } from "./pages/StaffPage";
import { StoriesPage } from "./pages/StoriesPage";
import { StoryEditorPage } from "./pages/StoryEditorPage";
import { SyndicationPage } from "./pages/SyndicationPage";
import { TaxonomyPage } from "./pages/TaxonomyPage";
import { WorkflowBoardPage } from "./pages/WorkflowBoardPage";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading session…
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Shell() {
  const { me, signOut, primaryRole, hasPermission } = useAuth();
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-2 py-1 hover:bg-zinc-100 ${isActive ? "bg-zinc-100 font-semibold text-zinc-900" : "text-zinc-600"}`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="text-sm font-semibold tracking-tight">
              Newsroom
            </NavLink>
            <nav className="flex flex-wrap items-center gap-1 text-sm">
              <NavLink to="/" end className={linkClass}>
                Home
              </NavLink>
              <NavLink to="/stories" className={linkClass}>
                Stories
              </NavLink>
              <NavLink to="/workflow" className={linkClass}>
                Workflow
              </NavLink>
              <NavLink to="/content-types" className={linkClass}>
                Types
              </NavLink>
              {(hasPermission("taxonomy.manage") || hasPermission("collection.edit")) && (
                <NavLink to="/taxonomy" className={linkClass}>
                  Sections
                </NavLink>
              )}
              <NavLink to="/alerts" className={linkClass}>
                Alerts
              </NavLink>
              <NavLink to="/collections" className={linkClass}>
                Collections
              </NavLink>
              <NavLink to="/media" className={linkClass}>
                Media
              </NavLink>
              {hasPermission("syndication.fetch") && (
                <NavLink to="/syndication" className={linkClass}>
                  Syndication
                </NavLink>
              )}
              {hasPermission("staff.manage") && (
                <NavLink to="/staff" className={linkClass}>
                  Staff
                </NavLink>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <div className="hidden text-right sm:block">
              <p className="font-medium leading-tight">
                {me?.user.displayName ?? "Staff"}
              </p>
              <p className="text-xs text-zinc-500">{primaryRole ?? "no role"}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="rounded-md border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-50"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route
            element={
              <RequireAuth>
                <Shell />
              </RequireAuth>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/content-types" element={<ContentTypesPage />} />
            <Route path="/stories" element={<StoriesPage />} />
            <Route path="/workflow" element={<WorkflowBoardPage />} />
            <Route path="/stories/:id" element={<StoryEditorPage />} />
            <Route path="/stories/:id/live" element={<LiveBlogPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/collections" element={<CollectionsPage />} />
            <Route path="/collections/:id" element={<CollectionEditorPage />} />
            <Route path="/media" element={<MediaPage />} />
            <Route path="/syndication" element={<SyndicationPage />} />
            <Route path="/taxonomy" element={<TaxonomyPage />} />
            <Route path="/staff" element={<StaffPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
