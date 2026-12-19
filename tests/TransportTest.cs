using Windows.Media;
using Windows.Media.Playback;

// No audio source. Only send commands to our own randomly named test session.
static class TransportTest {
    public static async Task Run(){
        using var player=new MediaPlayer();
        player.CommandManager.IsEnabled=false;
        var controller=player.SystemMediaTransportControls;
        var name="MateMixer test "+Guid.NewGuid().ToString("N");
        var seek=new TaskCompletionSource<double>(TaskCreationOptions.RunContinuationsAsynchronously);
        var play=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        controller.PlaybackPositionChangeRequested+=(_,args)=>seek.TrySetResult(args.RequestedPlaybackPosition.TotalSeconds);
        controller.ButtonPressed+=(_,args)=>play.TrySetResult(args.Button==SystemMediaTransportControlsButton.Play);
        controller.IsEnabled=true;
        controller.IsPlayEnabled=controller.IsPauseEnabled=controller.IsNextEnabled=true;
        var updater=controller.DisplayUpdater;
        updater.Type=MediaPlaybackType.Music;
        updater.MusicProperties.Title=name;
        updater.Update();
        controller.PlaybackStatus=MediaPlaybackStatus.Paused;
        controller.UpdateTimelineProperties(new SystemMediaTransportControlsTimelineProperties{
            StartTime=TimeSpan.Zero, EndTime=TimeSpan.FromSeconds(300),
            MinSeekTime=TimeSpan.Zero, MaxSeekTime=TimeSpan.FromSeconds(300), Position=TimeSpan.FromSeconds(35)
        });
        try {
            var bridge=new MediaBridge();
            for(int attempt=0;attempt<6;attempt++){
                await Task.Delay(350);
                var state=await bridge.Read();
                foreach(var choice in state?.Sources??[]){
                    var test=await bridge.Read(preferred:choice.Id);
                    if(test?.Title!=name)continue;
                    Console.WriteLine($"Own session: seek={test.CanSeek}, start={test.Position:F1}/{test.Duration:F1}");
                    await bridge.Read(new Transport(test.Track,"seek",137.5,choice.Id));
                    var observed=await seek.Task.WaitAsync(TimeSpan.FromSeconds(3));
                    if(Math.Abs(observed-137.5)>.01)throw new InvalidOperationException("Bad time");
                    Console.WriteLine($"Received seek to {observed:F1}s");
                    await bridge.Read(new Transport(test.Track,"toggle",0,choice.Id));
                    if(!await play.Task.WaitAsync(TimeSpan.FromSeconds(3)))throw new InvalidOperationException("Play");
                    Console.WriteLine("Play received by test session");
                    return;
                }
            }
            throw new Exception("Test session not registered");
        } finally {
            controller.PlaybackStatus=MediaPlaybackStatus.Closed;
            controller.IsEnabled=false;
        }
    }
}
