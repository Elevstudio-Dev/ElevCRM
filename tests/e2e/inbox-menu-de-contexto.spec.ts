/**
 * O MENU DO BOTÃO DIREITO NA CONVERSA DA LISTA — PELA TELA (pedido do dono, 02/12/2026).
 *
 * Transferir, lembrar, marcar como aguardando equipe e marcar como não lida, sem abrir a conversa.
 *
 * O unitário (`tests/unit/menu-de-contexto-da-conversa.test.tsx`) prova QUAIS itens aparecem e que cada
 * um chama a rota certa; o invariante de banco prova o SQL. O que só a tela prova é o caminho inteiro:
 * clique direito → menu → rota → banco → a lista pintando o resultado (o selo roxo, a bolinha), e o caso
 * que quase passou: marcar como não lida a conversa ABERTA, que a tela leria sozinha 1,5 s depois.
 *
 * A organização de teste é compartilhada: nomes próprios e improváveis, e a fixture é recriada e
 * apagada a cada teste.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { carregarEnvLocal } from "../../scripts/lib/env-de-teste";
import { lerCreds, loginComoAdmin } from "./helpers/login-admin";

const env = carregarEnvLocal();
const admin: SupabaseClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const NOME = "Zuleica Menu-Contexto";
const SESSAO = "aaaaaaaa-e2e0-4000-8000-00000000ab07";

let orgId = "";
let conversaId = "";

async function limpar() {
  const { data } = await admin.from("contacts").select("id").eq("organization_id", orgId).eq("display_name", NOME);
  for (const c of data ?? []) {
    const id = (c as { id: string }).id;
    const { data: convs } = await admin.from("conversations").select("id").eq("contact_id", id);
    for (const conv of convs ?? []) {
      await admin.from("agent_cases").delete().eq("conversation_id", (conv as { id: string }).id);
    }
    await admin.from("conversations").delete().eq("contact_id", id);
    await admin.from("contacts").delete().eq("id", id);
  }
  await admin.from("channel_sessions").delete().eq("id", SESSAO);
}

async function semear() {
  await limpar();
  const { error: eSess } = await admin.from("channel_sessions").insert({
    id: SESSAO,
    organization_id: orgId,
    waha_session_name: `menu-contexto-${Date.now()}`,
    webhook_secret_encrypted: "\\x00",
    status: "WORKING",
  });
  if (eSess) throw new Error(`fixture de canal falhou: ${eSess.message}`);
  const { data: ct, error: eCt } = await admin
    .from("contacts")
    .insert({ organization_id: orgId, display_name: NOME })
    .select("id")
    .single();
  if (eCt) throw new Error(`fixture de contato falhou: ${eCt.message}`);
  const agora = new Date().toISOString();
  const { data: conv, error: eConv } = await admin
    .from("conversations")
    .insert({
      organization_id: orgId,
      contact_id: (ct as { id: string }).id,
      channel_session_id: SESSAO,
      status: "open",
      assigned_to_user_id: null,
      // Em silêncio: a conversa espera uma PESSOA, então cai no bloco de pessoas com ou sem automático.
      bot_silenced_until: "infinity",
      last_inbound_at: agora,
      last_message_at: agora,
      unread_count_for_assignee: 0,
      last_message_preview: "mensagem de teste",
    })
    .select("id")
    .single();
  if (eConv) throw new Error(`fixture de conversa falhou: ${eConv.message}`);
  conversaId = (conv as { id: string }).id;
}

const linha = (page: Page) => page.locator("[data-conversation-id]", { hasText: NOME }).first();
const menu = (page: Page) => page.getByTestId("menu-de-contexto-da-conversa");

async function botaoDireito(page: Page) {
  await linha(page).click({ button: "right" });
  await expect(menu(page)).toBeVisible();
}

async function dadosDaConversa() {
  const { data } = await admin
    .from("conversations")
    .select("unread_count_for_assignee, snooze_until")
    .eq("id", conversaId)
    .single();
  return data as { unread_count_for_assignee: number; snooze_until: string | null };
}

async function casosDaConversa() {
  const { data } = await admin
    .from("agent_cases")
    .select("status, source")
    .eq("conversation_id", conversaId)
    .order("created_at");
  return (data ?? []) as Array<{ status: string; source: string }>;
}

test.describe("Inbox: o botão direito na conversa", () => {
  // O login com MFA já consome boa parte do teto padrão de 30 s.
  test.describe.configure({ timeout: 180_000 });

  test.beforeEach(async ({ page }) => {
    orgId = (lerCreds() as unknown as { org_id: string }).org_id;
    await semear();
    await loginComoAdmin(page, lerCreds());
    await page.goto("/app/inbox");
    await expect(linha(page)).toBeVisible({ timeout: 30_000 });
  });

  test.afterEach(async () => {
    if (orgId) await limpar();
  });

  test("marcar como aguardando equipe acende o selo roxo, e tirar o apaga", async ({ page }) => {
    await expect(linha(page).getByTestId("selo-aguardando-equipe")).toHaveCount(0);

    await botaoDireito(page);
    await page.getByRole("menuitem", { name: "Marcar como aguardando equipe" }).click();

    await expect(linha(page).getByTestId("selo-aguardando-equipe")).toBeVisible({ timeout: 15_000 });
    // Foi o clique que abriu o caso — à mão, e só um.
    expect(await casosDaConversa()).toEqual([{ status: "awaiting_human", source: "manual" }]);

    // O mesmo menu agora oferece o contrário.
    await botaoDireito(page);
    await expect(page.getByRole("menuitem", { name: "Marcar como aguardando equipe" })).toHaveCount(0);
    await page.getByRole("menuitem", { name: "Tirar de aguardando equipe" }).click();

    await expect(linha(page).getByTestId("selo-aguardando-equipe")).toHaveCount(0, { timeout: 15_000 });
    expect(await casosDaConversa()).toEqual([{ status: "cancelled", source: "manual" }]);
  });

  test("marcar como não lida acende a bolinha; 'marcar como lida' a apaga — sem abrir a conversa", async ({ page }) => {
    await expect(linha(page).getByTestId("nao-lidas")).toHaveCount(0);

    await botaoDireito(page);
    await page.getByRole("menuitem", { name: "Marcar como não lida" }).click();

    await expect(linha(page).getByTestId("nao-lidas")).toHaveText("1", { timeout: 15_000 });
    expect((await dadosDaConversa()).unread_count_for_assignee).toBe(1);
    // A conversa NÃO abriu: o painel continua pedindo para escolher uma.
    await expect(page.getByText("Selecione uma conversa", { exact: true })).toBeVisible();

    await botaoDireito(page);
    await expect(page.getByRole("menuitem", { name: "Marcar como não lida" })).toHaveCount(0);
    await page.getByRole("menuitem", { name: "Marcar como lida" }).click();

    await expect(linha(page).getByTestId("nao-lidas")).toHaveCount(0, { timeout: 15_000 });
    expect((await dadosDaConversa()).unread_count_for_assignee).toBe(0);
  });

  test("a conversa ABERTA marcada como não lida fecha, e a bolinha FICA (não é lida sozinha em 1,5 s)", async ({ page }) => {
    await linha(page).click();
    await expect(page.getByText("Selecione uma conversa", { exact: true })).toHaveCount(0);

    await botaoDireito(page);
    await page.getByRole("menuitem", { name: "Marcar como não lida" }).click();

    await expect(page.getByText("Selecione uma conversa", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(linha(page).getByTestId("nao-lidas")).toBeVisible({ timeout: 15_000 });
    // O tempo que a leitura automática levaria: a marca tem de sobreviver a ele.
    await page.waitForTimeout(3_000);
    await expect(linha(page).getByTestId("nao-lidas")).toBeVisible();
    expect((await dadosDaConversa()).unread_count_for_assignee).toBe(1);
  });

  test("transferir e lembrar: o diálogo de transferência abre e o submenu grava o lembrete", async ({ page }) => {
    await botaoDireito(page);
    await page.getByRole("menuitem", { name: "Transferir", exact: true }).click();
    // O diálogo NÃO é derrubado quando o menu fecha — esse foi o defeito que quase passou.
    await expect(page.getByRole("dialog", { name: /Transferir conversa/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Por último: lembrar pode tirar a conversa da lista até a hora do lembrete.
    await botaoDireito(page);
    await page.getByRole("menuitem", { name: "Lembrar" }).click();
    await page.getByRole("menuitem", { name: "Em 1 hora" }).click();
    await expect.poll(async () => (await dadosDaConversa()).snooze_until, { timeout: 15_000 }).not.toBeNull();
  });
});
