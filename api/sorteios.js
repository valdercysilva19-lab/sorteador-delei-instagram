
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      sucesso: false,
      mensagem: "Método não permitido."
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      sucesso: false,
      mensagem: "Configuração do Supabase incompleta."
    });
  }

  try {
    const resposta = await fetch(
      `${supabaseUrl}/rest/v1/`,
      {
        method: "GET",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`
        }
      }
    );

    if (!resposta.ok) {
      return res.status(502).json({
        sucesso: false,
        mensagem: "Não foi possível conectar ao Supabase."
      });
    }

    return res.status(200).json({
      sucesso: true,
      mensagem: "Conexão com o Supabase estabelecida."
    });
  } catch (erro) {
    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro ao conectar ao banco de dados."
    });
  }
}
