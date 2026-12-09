
export default async function handler(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      sucesso: false,
      mensagem: "Configuração do banco incompleta."
    });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({
      sucesso: false,
      mensagem: "Método não permitido."
    });
  }

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    "Content-Type": "application/json"
  };

  try {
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
          mensagem: "Erro ao consultar sorteios."
        });
      }

      return res.status(200).json({
        sucesso: true,
        sorteios: dados
      });
    }

    const { acao } = req.body || {};

    // CRIAR SORTEIO
    if (acao === "criar_sorteio") {
      const { premio, publicacao_url, regras, data_sorteio } = req.body;

      if (!premio || !String(premio).trim()) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Informe o prêmio."
        });
      }

      const resposta = await fetch(
        `${supabaseUrl}/rest/v1/sorteios`,
        {
          method: "POST",
          headers: {
            ...headers,
            Prefer: "return=representation"
          },
          body: JSON.stringify({
            premio: String(premio).trim(),
            publicacao_url: publicacao_url || null,
            regras: regras || null,
            data_sorteio: data_sorteio || null,
            status: "rascunho"
          })
        }
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        return res.status(502).json({
          sucesso: false,
          mensagem: "Não foi possível criar o sorteio."
        });
      }

      return res.status(201).json({
        sucesso: true,
        sorteio: dados[0]
      });
    }

    // SALVAR PARTICIPANTES
    if (acao === "salvar_participantes") {
      const { sorteio_id, participantes } = req.body;

      if (!sorteio_id || !Array.isArray(participantes) || participantes.length === 0) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Informe o sorteio e os participantes."
        });
      }

      const registros = participantes
        .filter(p => p && String(p.instagram_username || "").trim())
        .map(p => ({
          sorteio_id,
          instagram_username: String(p.instagram_username).trim().replace(/^@/, ""),
          comentario: p.comentario || null,
          comentario_id: p.comentario_id || null
        }));

      if (!registros.length) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Nenhum participante válido."
        });
      }

      const resposta = await fetch(
        `${supabaseUrl}/rest/v1/participantes`,
        {
          method: "POST",
          headers: {
            ...headers,
            Prefer: "return=representation"
          },
          body: JSON.stringify(registros)
        }
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        return res.status(502).json({
          sucesso: false,
          mensagem: "Não foi possível salvar os participantes."
        });
      }

      return res.status(201).json({
        sucesso: true,
        quantidade: dados.length,
        participantes: dados
      });
    }

    // REGISTRAR GANHADOR
    if (acao === "salvar_resultado") {
      const { sorteio_id, participante_id } = req.body;

      if (!sorteio_id || !participante_id) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Informe o sorteio e o ganhador."
        });
      }

      const resposta = await fetch(
        `${supabaseUrl}/rest/v1/resultados`,
        {
          method: "POST",
          headers: {
            ...headers,
            Prefer: "return=representation"
          },
          body: JSON.stringify({
            sorteio_id,
            participante_id,
            posicao: 1
          })
        }
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        return res.status(502).json({
          sucesso: false,
          mensagem: "Não foi possível registrar o resultado."
        });
      }

      return res.status(201).json({
        sucesso: true,
        resultado: dados[0]
      });
    }

    return res.status(400).json({
      sucesso: false,
      mensagem: "Ação não reconhecida."
    });

  } catch (erro) {
    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro interno ao acessar o banco."
    });
  }
}
