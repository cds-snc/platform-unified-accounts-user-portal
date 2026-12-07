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

To reset your password:
1. Visit the link and select your verification method: [reset password link](${resetLink})
1. Follow the prompts. When we ask for a code, enter: **${resetCode}** 

---

${givenName}

Pour réinitialiser votre mot de passe :
1. Suivez le lien, puis sélectionnez votre méthode de vérification : [le lien de réinitialisation du mot de passe](${resetLink})
1. Suivez les instructions à l'écran. Lorsqu'on vous demandera un code, saisissez : **${resetCode}** 
`,
});

export const getPasswordResetContactSupportTemplate = (contactUsUrl: string): GCNotifyTemplate => ({
  subject: "Reset password | Réinitialiser votre mot de passe",
  formResponse: `
Someone asked to reset your password, but your account is not fully set up yet. Please [contact us](${contactUsUrl}) for help.

---

Quelqu'un a demandé la réinitialisation de votre mot de passe, mais votre compte n'est pas encore entièrement configuré. Veuillez [nous contacter](${contactUsUrl}) pour obtenir de l'aide.`,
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
