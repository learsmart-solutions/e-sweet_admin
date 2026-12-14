import React from "react";
import { Link } from "../../lib/router";
import { buttonStyles } from "../../components/buttonStyles";
import AuthLayout from "./AuthLayout";
import { Notice } from "./fields";

// Forgot password (/forgot-password). The API has no staff password reset:
// an admin sends a new invite to the same email (Team & roles), and its
// link sets a new password.
const ForgotPasswordPage = () => (
  <AuthLayout title="Forgot your password?" intro="">
    <Notice tone="info" title="Ask the Admin for a new invite">
      They’ll invite your email again on Team &amp; roles and send you the link. It lets you choose a new password
      and lasts 48 hours.
    </Notice>
    <Link to="/login" className={`${buttonStyles.red} w-full`}>
      Back to log in
    </Link>
  </AuthLayout>
);

export default ForgotPasswordPage;
