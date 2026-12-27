#!/usr/bin/env python3
"""Cuts the example out of a newsreel and makes the altered copies, as people do when they post a film again.
  python3 newsreel.py <newsreel> <street>
<newsreel>  File:1956-05-21 France Digs in For Total War in Algeria.ogv, Universal Newsreel, public domain
<street>    File:Rue de Châteaudun, Paris June 2012.ogv, madlag, CC BY 2.0. Both are on Wikimedia Commons.
Needs ffmpeg and Pillow. The altered copies show the burning field only, where nobody is in the picture."""
import subprocess, tempfile, os, sys
from PIL import Image, ImageDraw

film, street = map(os.path.abspath, sys.argv[1:3]); here = os.path.dirname(os.path.abspath(__file__)); FIELD = ['-ss', '20.4', '-t', '6.8']
def x264(crf, sound='64k'): return ['-c:v', 'libx264', '-preset', 'veryslow', '-crf', str(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '1', '-b:a', sound]
def make(name, *a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a, '-map_metadata', '-1', '-movflags', '+faststart', f'{here}/{name}.mp4'], check=True)

with tempfile.TemporaryDirectory() as tmp:
    cap = Image.new('RGB', (202, 48), (200, 20, 40)); ImageDraw.Draw(cap).text((101, 24), 'LOOK AT THIS', fill='white', font_size=24, anchor='mm'); cap.save(f'{tmp}/cap.png')
    tune = "aevalsrc='0.3*sin(2*PI*t*220*pow(2,mod(floor(t*4)*7,12)/12))*exp(-7*mod(t,0.25))':d=12"
    make('newsreel-1956', '-ss', '12.6', '-to', '34.5', '-i', film, '-vf', 'scale=480:360', *x264(27))  # its title card up to where people are searched
    make('posted-with-caption', *FIELD, '-i', film, '-i', f'{tmp}/cap.png', '-filter_complex', '[0:v]scale=480:360,crop=202:360:150:0[c];[c][1:v]overlay=0:44', *x264(30, '32k'))
    make('posted-mirrored', *FIELD, '-i', film, '-f', 'lavfi', '-i', tune, '-map', '0:v', '-map', '1:a', '-shortest', '-vf', 'setpts=PTS/1.15,hflip,scale=400:300', '-r', '25', *x264(30, '48k'))
    make('street-same-voice', '-ss', '14', '-t', '16', '-i', street, '-ss', '17.6', '-t', '16', '-i', film, '-map', '0:v', '-map', '1:a', '-vf', 'scale=480:270', *x264(30))
