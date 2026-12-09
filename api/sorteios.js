
export default async function handler(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      sucesso: false,
      mensagem: "Configuração do Supabase incompleta."
    });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({
      sucesso: false,
      mensagem: "Método não permitido."
    });
  }

  try {
    const headers = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json"
    };

    // CONSULTAR SORTEIOS
    if (req.method === "GET") {
      const resposta = await fetch(
        `${supabaseUrl}/rest/v1/sorteios?select=*&order=created_at.desc`,
        { headers }
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        return res.status(502).json({
          sucesso: false,
          mensagem: "Não foi possível consultar os sorteios."
        });
      }

      return res.status(200).json({
        sucesso: true,
        sorteios: dados
      });
    }

    // CRIAR SORTEIO
    if (req.method === "POST") {
      const { premio, publicacao_url, regras, data_sorteio } = req.body || {};

      if (!premio || !String(premio).trim()) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Informe o prêmio do sorteio."
        });
      }

      const novoSorteio = {
        premio: String(premio).trim(),
        publicacao_url: publicacao_url || null,
        regras: regras || null,
        data_sorteio: data_sorteio || null,
        status: "rascunho"
      };

      const resposta = await fetch(
        `${supabaseUrl}/rest/v1/sorteios`,
        {
          method: "POST",
          headers: {
            ...headers,
            Prefer: "return=representation"
          },
          body: JSON.stringify(novoSorteio)
        }
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        return res.status(502).json({
          sucesso: false,
          mensagem: "Não foi possível salvar o sorteio."
        });
      }

      return res.status(201).json({
        sucesso: true,
        mensagem: "Sorteio criado com sucesso.",
        sorteio: dados[0]
      });
    }
  } catch (erro) {
    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro interno ao acessar o banco de dados."
    });
  }
}
