import React, { Suspense, useEffect } from "react";
import { Link, navigate, useRoute } from "./lib/router";
import { homeFor, homeNameFor, useSession } from "./lib/session";
import { canOpen, findSection } from "./sections";
import AdminShell from "./components/shell/AdminShell";
import EmptyState from "./components/EmptyState";
import { buttonStyles } from "./components/buttonStyles";
import ComingSoon from "./pages/ComingSoon";
import DriverStandIn from "./pages/DriverStandIn";
import NoPermission from "./pages/NoPermission";
import LogInPage from "./pages/auth/LogInPage";
import ActivatePage from "./pages/auth/ActivatePage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";

// Moves to `to` after render; used for every redirect below so routing
// stays a plain function of (route, session).
const Redirect = ({ to }) => {
  useEffect(() => {
    navigate(to, { replace: true });
  }, [to]);
  return null;
};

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
  const session = useSession();

  const PublicPage = PUBLIC_PAGES[route];
  if (PublicPage) {
    return session ? <Redirect to={homeFor(session.role)} /> : <PublicPage />;
  }
  if (!session) return <Redirect to="/login" />;

  // Drivers only ever see the driver app; everyone else only the dashboard.
  const driverRoute = route === "/driver" || route.startsWith("/driver/");
  if (session.role === "driver") {
    return driverRoute ? <DriverStandIn session={session} /> : <Redirect to="/driver" />;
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
