import React, { Suspense, lazy } from "react";
import { Link, useRoute } from "./lib/router";
import { checkSession, homeFor, homeNameFor, useSessionState } from "./lib/session";
import { INVITE_PATH } from "./lib/auth";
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
  "/forgot-password": ForgotPasswordPage,
};

// The invite link opens even when someone is signed in on this device (an
// admin trying the link they just made, say).
const INVITE_PAGES = new Set([INVITE_PATH, "/activate"]);

// While the API says who is signed in, or when it can't be reached.
const SessionWait = ({ status }) =>
  status === "checking" ? (
    <div className="grid min-h-svh place-items-center text-sm font-semibold text-muted" role="status">
      Opening the dashboard…
    </div>
  ) : (
    <div className="grid min-h-svh place-items-center p-5">
      <EmptyState
        title={status === "offline" ? "No internet connection" : "Couldn’t reach the kitchen system"}
        action={
          <button type="button" onClick={checkSession} className={buttonStyles.red}>
            Try again
          </button>
        }
      >
        {status === "offline"
          ? "Check your connection, then try again."
          : "Something went wrong on our side. Try again in a moment."}
      </EmptyState>
    </div>
  );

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
  // The API's answer to "who is signed in". Any 401 later (the session
  // ended, or the person was removed) clears it and lands on the log in.
  const { status, session } = useSessionState();

  if (INVITE_PAGES.has(route)) return <ActivatePage />;
  if (status !== "ready") return <SessionWait status={status} />;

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
