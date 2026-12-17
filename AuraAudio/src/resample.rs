//! Streaming sample rate converter (windowed sinc), mono f32.
//! Used to turn whatever rate the microphone runs at (usually 48 kHz, sometimes 44.1 or 16 kHz)
//! into the 16 kHz the speech model wants, with a proper low-pass so nothing folds back as noise.

use std::f64::consts::PI;

pub struct Resampler {
    /// input samples per output sample
    ratio: f64,
    /// low-pass cutoff relative to the input Nyquist (below 1 when going down)
    cutoff: f64,
    /// kernel reaches this many input samples to each side
    half: usize,
    /// input samples not yet fully used; starts with `half` zeros so the first output has a full window
    buf: Vec<f32>,
    /// position of the next output sample inside `buf`
    pos: f64,
    passthrough: bool,
}

impl Resampler {
    pub fn new(in_rate: u32, out_rate: u32) -> Self {
        let ratio = in_rate as f64 / out_rate as f64;
        let cutoff = (1.0 / ratio).min(1.0) * 0.95;
        // about 16 zero crossings of the kernel on each side
        let half = (16.0 / cutoff).ceil() as usize;
        Resampler {
            ratio,
            cutoff,
            half,
            buf: vec![0.0; half],
            pos: half as f64,
            passthrough: in_rate == out_rate,
        }
    }

    fn kernel(&self, x: f64) -> f64 {
        let h = self.half as f64;
        if x.abs() >= h {
            return 0.0;
        }
        let a = PI * self.cutoff * x;
        let sinc = if x.abs() < 1e-9 { 1.0 } else { a.sin() / a };
        let window = 0.5 * (1.0 + (PI * x / h).cos());
        self.cutoff * sinc * window
    }

    pub fn process(&mut self, input: &[f32]) -> Vec<f32> {
        if self.passthrough {
            return input.to_vec();
        }
        self.buf.extend_from_slice(input);
        let mut out = Vec::with_capacity((input.len() as f64 / self.ratio) as usize + 2);
        loop {
            let base = self.pos.floor() as isize;
            let hi = base + self.half as isize;
            if hi >= self.buf.len() as isize {
                break;
            }
            let lo = base - self.half as isize + 1;
            let mut acc = 0.0f64;
            for j in lo..=hi {
                let s = self.buf[j as usize] as f64;
                acc += s * self.kernel(j as f64 - self.pos);
            }
            out.push(acc as f32);
            self.pos += self.ratio;
        }
        // forget what no output will need again
        let keep_from = (self.pos.floor() as isize - self.half as isize).max(0) as usize;
        if keep_from > 0 {
            self.buf.drain(0..keep_from);
            self.pos -= keep_from as f64;
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sine(rate: u32, freq: f64, seconds: f64) -> Vec<f32> {
        let n = (rate as f64 * seconds) as usize;
        (0..n)
            .map(|i| (2.0 * PI * freq * i as f64 / rate as f64).sin() as f32 * 0.5)
            .collect()
    }

    fn rms(v: &[f32]) -> f64 {
        (v.iter().map(|x| (*x as f64).powi(2)).sum::<f64>() / v.len() as f64).sqrt()
    }

    fn run(in_rate: u32, freq: f64) -> Vec<f32> {
        let mut r = Resampler::new(in_rate, 16000);
        let input = sine(in_rate, freq, 1.0);
        let mut out = Vec::new();
        // feed in odd-sized chunks like a sound card would
        for chunk in input.chunks(441) {
            out.extend(r.process(chunk));
        }
        out
    }

    #[test]
    fn length_follows_the_ratio() {
        for rate in [48000u32, 44100, 32000, 16000, 8000] {
            let out = run(rate, 440.0);
            let expected = 16000i64;
            assert!((out.len() as i64 - expected).abs() < 120, "{rate}: {}", out.len());
        }
    }

    #[test]
    fn speech_band_passes_at_full_level() {
        for rate in [48000u32, 44100, 32000] {
            for freq in [300.0, 1000.0, 3000.0, 6000.0] {
                let out = run(rate, freq);
                let level = rms(&out[800..out.len() - 800]) / (0.5 / 2f64.sqrt());
                assert!((level - 1.0).abs() < 0.06, "{rate} Hz in, {freq} Hz: {level}");
            }
        }
    }

    #[test]
    fn what_16k_cannot_hold_is_removed() {
        // 10 kHz would fold down to 6 kHz as a loud false tone without the low-pass
        let out = run(48000, 10000.0);
        assert!(rms(&out[800..out.len() - 800]) < 0.01);
        let out = run(44100, 12000.0);
        assert!(rms(&out[800..out.len() - 800]) < 0.01);
    }

    #[test]
    fn same_rate_is_untouched() {
        let mut r = Resampler::new(16000, 16000);
        let input = sine(16000, 500.0, 0.1);
        assert_eq!(r.process(&input), input);
    }

    #[test]
    fn chunking_does_not_change_the_result() {
        let input = sine(48000, 700.0, 0.5);
        let mut whole = Resampler::new(48000, 16000);
        let a = whole.process(&input);
        let mut parts = Resampler::new(48000, 16000);
        let mut b = Vec::new();
        for c in input.chunks(97) {
            b.extend(parts.process(c));
        }
        let n = a.len().min(b.len());
        assert!(n > 7000);
        for i in 0..n {
            assert!((a[i] - b[i]).abs() < 1e-5, "sample {i}");
        }
    }

    #[test]
    fn upsampling_works_too() {
        let out = run(8000, 1000.0);
        let level = rms(&out[800..out.len() - 800]) / (0.5 / 2f64.sqrt());
        assert!((level - 1.0).abs() < 0.06, "{level}");
    }
}
