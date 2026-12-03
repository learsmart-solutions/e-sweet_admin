import React, { Suspense, useEffect } from "react";
import { Link, navigate, useRoute } from "./lib/router";
import { homeFor, useSession } from "./lib/session";
import { canOpen, findSection } from "./sections";
import AdminShell from "./components/shell/AdminShell";
import EmptyState from "./components/EmptyState";
import { buttonStyles } from "./components/buttonStyles";
import ComingSoon from "./pages/ComingSoon";
import NoPermission from "./pages/NoPermission";
import RiderStandIn from "./pages/RiderStandIn";
import SignInStandIn from "./pages/SignInStandIn";

// Moves to `to` after render; used for every redirect below so routing
// stays a plain function of (route, session).
const Redirect = ({ to }) => {
  useEffect(() => {
    navigate(to, { replace: true });
  }, [to]);
  return null;
};

const NotFound = ({ role }) => (
  <div className="grid min-h-[calc(100svh-48px)] place-items-center">
    <EmptyState
      title="Page not found"
      action={
        <Link to={homeFor(role)} className={buttonStyles.red}>
          Back to live orders →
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

  if (route === "/login") {
    return session ? <Redirect to={homeFor(session.role)} /> : <SignInStandIn />;
  }
  if (!session) return <Redirect to="/login" />;

  // Riders only ever see the rider app; everyone else only the dashboard.
  const riderRoute = route === "/rider" || route.startsWith("/rider/");
  if (session.role === "rider") {
    return riderRoute ? <RiderStandIn session={session} /> : <Redirect to="/rider" />;
  }
  if (route === "/" || riderRoute) return <Redirect to={homeFor(session.role)} />;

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
