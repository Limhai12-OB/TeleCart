package com.telecart.notification.email;

import com.telecart.identity.mail.IdentityMail;

/**
 * Plain-text identity emails. English only in IM1; Khmer wording awaits approved translations
 * (recorded as an open issue). Links point at the configured application URL, never at a value
 * derived from the request's Host header.
 */
final class EmailTemplates {

    private EmailTemplates() {
    }

    static String subject(IdentityMail.Template template) {
        return switch (template) {
            case EMAIL_VERIFICATION -> "TeleCart: confirm your recovery email";
            case PASSWORD_RESET -> "TeleCart: reset your password";
            case PASSWORD_CHANGED -> "TeleCart: your password was changed";
            case RECOVERY_EMAIL_CHANGED -> "TeleCart: your recovery email was changed";
            case PAYMENT_SETTINGS_CHANGED -> "TeleCart: payment details of your store were changed";
        };
    }

    static String body(IdentityMail.Template template, String username, String link) {
        String greeting = "Hello " + username + ",\n\n";
        String footer = "\n\nIf you did not request this, you can ignore this email. TeleCart will never ask for your "
                + "password, bank PIN or one-time codes.\n\n- TeleCart";
        return greeting + switch (template) {
            case EMAIL_VERIFICATION -> "Confirm this address as the recovery email of your TeleCart seller account. "
                    + "Open the link below while signed in and press Confirm. The link expires in 24 hours.\n\n" + link;
            case PASSWORD_RESET -> "We received a request to reset the password of your TeleCart seller account. "
                    + "Open the link below and choose a new password. The link expires in 15 minutes and works once.\n\n" + link;
            case PASSWORD_CHANGED -> "The password of your TeleCart seller account was changed and your other sessions were "
                    + "signed out. If this was not you, reset your password immediately and contact TeleCart support.";
            case RECOVERY_EMAIL_CHANGED -> "The recovery email of your TeleCart seller account was changed to a new address. "
                    + "If this was not you, contact TeleCart support immediately.";
            case PAYMENT_SETTINGS_CHANGED -> "Payment details of one of your TeleCart stores were changed and your other sessions were "
                    + "signed out. Online payment methods stay unavailable to customers until TeleCart has reviewed the change. "
                    + "If this was not you, contact TeleCart support immediately.";
        } + footer;
    }
}
