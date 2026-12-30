import "./recordingWaveform.css";

const barHeights = [4, 7, 13, 21, 14, 8, 5, 10, 18, 25, 20, 11, 6, 10, 16, 23, 17, 9, 5];

export function RecordingWaveform() {
  return (
    <span className="recording-waveform" aria-hidden="true">
      {barHeights.map((height, index) => (
        <span
          className="recording-waveform__bar"
          key={index}
          style={{ height, animationDelay: `${index * -65}ms` }}
        />
      ))}
    </span>
  );
}
