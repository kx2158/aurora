use std::io::{self, Read, Write};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::time::Duration;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Device, Host, SampleFormat};

use crate::resample::Resampler;

const OUT_RATE: u32 = 16000;
/// 40 ms of 16 kHz audio, the piece size Aura's voice detection was tuned for
const CHUNK: usize = 640;

fn arg_value(args: &[String], name: &str) -> Option<String> {
    args.iter().position(|a| a == name).and_then(|i| args.get(i + 1)).cloned()
}

fn pick_device(host: &Host, wanted: &str) -> Option<Device> {
    if wanted.trim().is_empty() {
        return host.default_input_device();
    }
    let w = wanted.trim().to_lowercase();
    let mut partial: Option<Device> = None;
    if let Ok(devices) = host.input_devices() {
        for d in devices {
            let name = match d.name() {
                Ok(n) => n.to_lowercase(),
                Err(_) => continue,
            };
            if name == w {
                return Some(d);
            }
            // Aura's list comes from the old Windows API, which cuts names at 31 characters
            if partial.is_none() && (name.starts_with(&w) || w.starts_with(&name) || name.contains(&w)) {
                partial = Some(d);
            }
        }
    }
    partial
}

fn to_i16(s: f32) -> i16 {
    (s.clamp(-1.0, 1.0) * 32767.0).round() as i16
}

fn downmix<T: Copy>(data: &[T], channels: usize, conv: impl Fn(T) -> f32) -> Vec<f32> {
    if channels <= 1 {
        return data.iter().map(|s| conv(*s)).collect();
    }
    data.chunks_exact(channels)
        .map(|frame| frame.iter().map(|s| conv(*s)).sum::<f32>() / channels as f32)
        .collect()
}

pub fn run() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let host = cpal::default_host();

    if args.iter().any(|a| a == "--list") {
        if let Ok(devices) = host.input_devices() {
            for d in devices {
                if let Ok(n) = d.name() {
                    println!("{n}");
                }
            }
        }
        return;
    }

    let wanted = arg_value(&args, "--device").unwrap_or_default();
    let device = match pick_device(&host, &wanted) {
        Some(d) => d,
        None => match host.default_input_device() {
            Some(d) => {
                if !wanted.trim().is_empty() {
                    eprintln!("ERROR no microphone called \"{wanted}\", using the default one");
                }
                d
            }
            None => {
                eprintln!("ERROR no microphone found");
                std::process::exit(3);
            }
        },
    };

    let supported = match device.default_input_config() {
        Ok(c) => c,
        Err(e) => {
            eprintln!("ERROR cannot read the microphone format: {e}");
            std::process::exit(3);
        }
    };
    let format = supported.sample_format();
    let channels = supported.channels() as usize;
    let rate = supported.sample_rate().0;
    let config: cpal::StreamConfig = supported.into();

    let (tx, rx) = mpsc::channel::<Vec<f32>>();
    let on_error = |e: cpal::StreamError| {
        eprintln!("ERROR microphone stream stopped: {e}");
        std::process::exit(4);
    };

    let stream = match format {
        SampleFormat::F32 => {
            let tx = tx.clone();
            device.build_input_stream(
                &config,
                move |data: &[f32], _: &cpal::InputCallbackInfo| {
                    let _ = tx.send(downmix(data, channels, |s| s));
                },
                on_error,
                None,
            )
        }
        SampleFormat::I16 => {
            let tx = tx.clone();
            device.build_input_stream(
                &config,
                move |data: &[i16], _: &cpal::InputCallbackInfo| {
                    let _ = tx.send(downmix(data, channels, |s| s as f32 / 32768.0));
                },
                on_error,
                None,
            )
        }
        SampleFormat::U16 => {
            let tx = tx.clone();
            device.build_input_stream(
                &config,
                move |data: &[u16], _: &cpal::InputCallbackInfo| {
                    let _ = tx.send(downmix(data, channels, |s| (s as f32 - 32768.0) / 32768.0));
                },
                on_error,
                None,
            )
        }
        SampleFormat::I32 => {
            let tx = tx.clone();
            device.build_input_stream(
                &config,
                move |data: &[i32], _: &cpal::InputCallbackInfo| {
                    let _ = tx.send(downmix(data, channels, |s| s as f32 / 2147483648.0));
                },
                on_error,
                None,
            )
        }
        other => {
            eprintln!("ERROR microphone format {other:?} is not supported");
            std::process::exit(3);
        }
    };
    let stream = match stream {
        Ok(s) => s,
        Err(e) => {
            eprintln!("ERROR cannot open the microphone: {e}");
            std::process::exit(3);
        }
    };
    if let Err(e) = stream.play() {
        eprintln!("ERROR cannot start the microphone: {e}");
        std::process::exit(3);
    }
    drop(tx);

    let name = device.name().unwrap_or_else(|_| "unknown".to_string());
    eprintln!("INFO {name}|{rate}|{channels}|{format:?}");

    // when Aura closes our stdin (or dies), stop instead of lingering with the microphone open
    std::thread::spawn(|| {
        let mut sink = [0u8; 64];
        let mut stdin = io::stdin();
        loop {
            match stdin.read(&mut sink) {
                Ok(0) | Err(_) => std::process::exit(0),
                Ok(_) => {}
            }
        }
    });

    let mut resampler = Resampler::new(rate, OUT_RATE);
    let mut pending: Vec<f32> = Vec::with_capacity(CHUNK * 4);
    let stdout = io::stdout();
    let mut out = stdout.lock();
    loop {
        match rx.recv_timeout(Duration::from_millis(500)) {
            Ok(mono) => pending.extend(resampler.process(&mono)),
            Err(RecvTimeoutError::Timeout) => continue,
            Err(RecvTimeoutError::Disconnected) => break,
        }
        while pending.len() >= CHUNK {
            let mut bytes = Vec::with_capacity(CHUNK * 2);
            for s in pending.drain(..CHUNK) {
                bytes.extend_from_slice(&to_i16(s).to_le_bytes());
            }
            if out.write_all(&bytes).is_err() || out.flush().is_err() {
                return;
            }
        }
    }
}
