using System;
using System.Diagnostics;
using System.IO;

internal static class Launcher
{
    private static void Main()
    {
        var appImage = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "output", "PizzaClub");
        var appDirectory = Path.Combine(appImage, "app");
        var executable = Path.Combine(appImage, "PizzaClub.exe");
        Process.Start(new ProcessStartInfo
        {
            FileName = executable,
            WorkingDirectory = appDirectory,
            UseShellExecute = true
        });
    }
}