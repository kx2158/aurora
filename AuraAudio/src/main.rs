//! Neon microphone helper.
//!
//! Opens the microphone through WASAPI at the rate the device really runs at, turns it into mono, converts it to
//! 16 kHz with a proper low-pass, and writes raw little-endian 16-bit samples to stdout in 40 ms pieces.
//! Neon reads that pipe in place of the Windows legacy capture path. Nothing here changes the loudness or
//! filters the voice: what the device delivers is what the speech engine gets.
//!
//!   aurora-audio-capture.exe                  default microphone
//!   aurora-audio-capture.exe --device "name"  microphone whose name matches (prefix, as Neon's list shortens names)
//!   aurora-audio-capture.exe --list           print every microphone name, one per line
//!
//! stderr: one "INFO device|rate|channels|format" line when the stream is running, "ERROR ..." lines otherwise.
//! The helper ends when stdout closes, when its stdin closes (Neon closed or crashed), or when the device goes away.
#![allow(dead_code)]

mod resample;

#[cfg(windows)]
mod capture;

#[cfg(windows)]
fn main() {
    capture::run();
}

#[cfg(not(windows))]
fn main() {
    eprintln!("ERROR the capture helper only runs on Windows");
    std::process::exit(2);
}
