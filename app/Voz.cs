using System;
using System.Linq;
using System.Speech.Recognition;
using System.Text.Json;

// Reconocimiento de voz de Windows, presentado a la web como SpeechRecognition.
class Voz
{
    readonly Action<string> enviar;
    SpeechRecognitionEngine motor;
    int actual;

    public Voz(Action<string> enviar) { this.enviar = enviar; }

    public void Orden(string json)
    {
        using var d = JsonDocument.Parse(json);
        var r = d.RootElement;
        var cmd = r.GetProperty("voz").GetString();
        var id = r.GetProperty("id").GetInt32();
        if (cmd == "start") Iniciar(id);
        else if (id == actual) Parar(true);
    }

    void Evento(int id, string tipo, string texto = "", bool final = false) =>
        enviar(JsonSerializer.Serialize(new { voz = tipo, id, texto, final }));

    void Iniciar(int id)
    {
        Parar(true);
        actual = id;
        try
        {
            var info = SpeechRecognitionEngine.InstalledRecognizers()
                .FirstOrDefault(x => x.Culture.TwoLetterISOLanguageName == "es");
            if (info == null) { Evento(id, "error", "language-not-supported"); Evento(id, "end"); return; }
            motor = new SpeechRecognitionEngine(info);
            var nombre = new GrammarBuilder("jarvis") { Culture = info.Culture };
            motor.LoadGrammar(new Grammar(nombre));
            motor.LoadGrammar(new DictationGrammar());
            motor.SetInputToDefaultAudioDevice();
            motor.EndSilenceTimeout = TimeSpan.FromMilliseconds(500);
            motor.SpeechHypothesized += (s, e) => { if (id == actual) Evento(id, "result", e.Result.Text); };
            motor.SpeechRecognized += (s, e) => { if (id == actual) Evento(id, "result", e.Result.Text, true); };
            motor.RecognizeAsync(RecognizeMode.Multiple);
            Evento(id, "start");
        }
        catch (Exception)
        {
            Parar(false);
            Evento(id, "error", "audio-capture");
            Evento(id, "end");
        }
    }

    void Parar(bool avisar)
    {
        if (motor == null) return;
        var viejo = motor;
        motor = null;
        try { viejo.RecognizeAsyncCancel(); viejo.Dispose(); } catch (Exception) { }
        if (avisar) Evento(actual, "end");
    }
}
