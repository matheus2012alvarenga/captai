import type { AuthError } from "@supabase/supabase-js";

/** Traduz erros do Supabase Auth para mensagens amigáveis em pt-BR. */
export function authErrorMessage(error: Pick<AuthError, "code" | "message" | "status"> | null | undefined): string {
  if (!error) return "Algo deu errado. Tente de novo.";

  switch (error.code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos.";
    case "email_not_confirmed":
      return "Confirme seu e-mail antes de entrar. Procure o link na sua caixa de entrada (e no spam).";
    case "user_already_exists":
    case "email_exists":
      return "Já existe uma conta com este e-mail. Tente entrar.";
    case "weak_password":
      return "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.";
    case "email_address_invalid":
      return "Este e-mail não é aceito. Use outro endereço.";
    case "email_address_not_authorized":
      // SMTP padrão do Supabase só envia para membros do time do projeto
      return "Não conseguimos enviar e-mail para este endereço ainda. Fale com o suporte.";
    case "signup_disabled":
      return "Novos cadastros estão desativados no momento.";
    case "otp_expired":
      return "O link expirou. Peça um novo.";
    case "provider_disabled":
    case "validation_failed":
      if (/provider is not enabled/i.test(error.message)) {
        return "Login com Google ainda não está ativado. Use e-mail e senha.";
      }
      break;
  }

  if (error.status === 429) return "Muitas tentativas em pouco tempo. Aguarde alguns minutos.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}
