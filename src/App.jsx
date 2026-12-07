import React, { Suspense, lazy, useEffect, useSyncExternalStore } from "react";
import { Link, useRoute } from "./lib/router";
import { homeFor, homeNameFor, signOut, useSession } from "./lib/session";
import { getVersion, subscribe } from "./lib/api";
import { isSessionCurrent } from "./lib/auth";
import { canOpen, findSection } from "./sections";
import AdminShell from "./components/shell/AdminShell";
import EmptyState from "./components/EmptyState";
import Redirect from "./components/Redirect";
import { buttonStyles } from "./components/buttonStyles";
import ComingSoon from "./pages/ComingSoon";
import NoPermission from "./pages/NoPermission";
import LogInPage from "./pages/auth/LogInPage";
import ActivatePage from "./pages/auth/ActivatePage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";

// The driver app (Figma "Rider app") is only loaded on drivers' phones.
// Its files live in pages/rider/; the role and URL are "driver".
const RiderApp = lazy(() => import("./pages/rider/RiderApp"));
const RiderLogIn = lazy(() => import("./pages/rider/RiderLogIn"));

// Pages for people who aren't signed in. Signed-in people are sent home.
const PUBLIC_PAGES = {
  "/login": LogInPage,
  "/activate": ActivatePage,
  "/forgot-password": ForgotPasswordPage,
};

const NotFound = ({ role }) => (
  <div className="grid min-h-[calc(100svh-48px)] place-items-center">
    <EmptyState
      title="Page not found"
      action={
        <Link to={homeFor(role)} className={buttonStyles.red}>
          Back to {homeNameFor(role)} →
        </Link>
      }
    >
      This link doesn't go anywhere in the dashboard.
    </EmptyState>
  </div>
);

const App = () => {
  const route = useRoute();
  const savedSession = useSession();
  // Re-checked whenever the team list changes: someone removed or given
  // another role on Team & roles is signed out and logs in again.
  useSyncExternalStore(subscribe, getVersion);
  const stale = Boolean(savedSession) && !isSessionCurrent(savedSession);
  const session = stale ? null : savedSession;
  useEffect(() => {
    if (stale) signOut();
  }, [stale]);

  const driverRoute = route === "/driver" || route.startsWith("/driver/");

  // The driver app has its own log in (Figma "Rider · Log in"); everyone
  // else uses the staff pages. Signed-in people are sent home.
  if (route === "/driver/login") {
    if (session) return <Redirect to={homeFor(session.role)} />;
    return (
      <Suspense fallback={null}>
        <RiderLogIn />
      </Suspense>
    );
  }
  const PublicPage = PUBLIC_PAGES[route];
  if (PublicPage) {
    return session ? <Redirect to={homeFor(session.role)} /> : <PublicPage />;
  }
  // Signed out: drivers' links go to the driver log in.
  if (!session) return <Redirect to={driverRoute ? "/driver/login" : "/login"} />;

  // Drivers only ever see the driver app; everyone else only the dashboard.
  if (session.role === "driver") {
    return driverRoute ? (
      <Suspense fallback={null}>
        <RiderApp session={session} route={route} />
      </Suspense>
    ) : (
      <Redirect to="/driver" />
    );
  }
  if (route === "/" || driverRoute) return <Redirect to={homeFor(session.role)} />;

  const section = findSection(route);
  let content;
  if (!section) {
    content = <NotFound role={session.role} />;
  } else if (!canOpen(section, session.role)) {
    content = <NoPermission section={section} role={session.role} />;
  } else {
    const Page = section.page ?? ComingSoon;
    content = <Page section={section} route={route} session={session} />;
  }

  return (
    <AdminShell session={session} activeId={section?.id}>
      <Suspense fallback={null}>{content}</Suspense>
    </AdminShell>
  );
};

export default App;
