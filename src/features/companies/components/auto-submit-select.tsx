"use client";

import type { ComponentProps } from "react";

/** <select> que envia o formulário (GET) ao mudar — ex.: trocar a UF recarrega as cidades. */
export function AutoSubmitSelect(props: ComponentProps<"select">) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
