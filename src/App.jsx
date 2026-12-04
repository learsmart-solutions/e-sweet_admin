import React, { Suspense, lazy } from "react";
import { Link, useRoute } from "./lib/router";
import { homeFor, homeNameFor, useSession } from "./lib/session";
import { canOpen, findSection } from "./sections";
import AdminShell from "./components/shell/AdminShell";
import EmptyState from "./components/EmptyState";
import Redirect from "./components/Redirect";
import { buttonStyles } from "./components/buttonStyles";
import ComingSoon from "./pages/ComingSoon";
import NoPermission from "./pages/NoPermission";
import SignInStandIn from "./pages/SignInStandIn";

// The driver app (Figma "Rider app") is only loaded on drivers' phones.
// Its files live in pages/rider/; the role and URL are "driver".
const RiderApp = lazy(() => import("./pages/rider/RiderApp"));
const RiderLogIn = lazy(() => import("./pages/rider/RiderLogIn"));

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

  const driverRoute = route === "/driver" || route.startsWith("/driver/");

  if (route === "/login" || route === "/driver/login") {
    if (session) return <Redirect to={homeFor(session.role)} />;
    return route === "/login" ? (
      <SignInStandIn />
    ) : (
      <Suspense fallback={null}>
        <RiderLogIn />
      </Suspense>
    );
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
