' Captaí — liga o worker do WhatsApp (via PM2) quando o Windows inicia, sem abrir janela.
' Instalado em: shell:startup (pasta Inicializar do Windows). Para desligar o início automático, apague o atalho de lá.
Set sh = CreateObject("WScript.Shell")
WScript.Sleep 20000 ' espera a internet subir
sh.Run "cmd /c ""%APPDATA%\npm\pm2.cmd"" resurrect", 0, False
