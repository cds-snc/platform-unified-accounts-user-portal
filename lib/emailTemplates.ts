type GCNotifyTemplate = {
  subject: string;
  formResponse: string;
};

export const getPasswordResetTemplate = (
  givenName: string,
  resetCode: string,
  resetLink: string
): GCNotifyTemplate => ({
  subject: "Reset password | Réinitialiser votre mot de passe",
  formResponse: `
${givenName}

1. Visit [reset password link](${resetLink}) and choose your verification method. Use it to navigate to the reset password screen.
1. GC Platform will ask for a code. Enter: **${resetCode}** 

---

${givenName}

1. Visitez [le lien de réinitialisation du mot de passe](${resetLink}) et choisissez votre méthode de vérification. Utilisez-la pour accéder à l'écran de réinitialisation du mot de passe.
1. Plateforme GC vous demandera un code. Saisissez : **${resetCode}** 
`,
});

export const getPasswordResetContactSupportTemplate = (contactUsUrl: string): GCNotifyTemplate => ({
  subject: "Reset password | Confirmer votre inscription",
  formResponse: `
Someone asked to reset your password, but your account is not fully set up yet. Please [contact us](${contactUsUrl}) for help.

---

FR - Someone asked to reset your password, but your account is not fully set up yet. Please [contact us](${contactUsUrl}) for help.`,
});

export const getSecurityCodeTemplate = (code: string): GCNotifyTemplate => ({
  subject: "Your security code | Votre code de sécurité",
  formResponse: `
**Your security code | Votre code de sécurité**


${code}`,
});

export const getAccountRestrictedTemplate = (contactUsUrl: string): GCNotifyTemplate => ({
  subject: "Account access issue | Problème d'accès au compte",
  formResponse: `
**Account access issue | Problème d'accès au compte**

Someone tried to sign in to your account, but your account is currently locked or disabled. Please [contact us](${contactUsUrl}) for help.

---

Quelqu'un a tenté de se connecter à votre compte, mais celui-ci est actuellement verrouillé ou désactivé. Veuillez [nous contacter](${contactUsUrl}) pour obtenir de l'aide.`,
});

export const getPasswordChangedTemplate = (contactUsUrl: string): GCNotifyTemplate => ({
  subject: "Password changed | Mot de passe modifié",
  formResponse: `
**Password changed | Mot de passe modifié**

Your password has been successfully changed. If you did not make this change, please [contact support](${contactUsUrl}) immediately.

---

Votre mot de passe a été modifié avec succès. Si vous n'avez pas effectué ce changement, veuillez [contacter le support](${contactUsUrl}) immédiatement.`,
});
