import akhil from "../assets/faces/akhil.webp";
import appanna from "../assets/faces/appanna.webp";
import bujji from "../assets/faces/bujji.webp";
import chanti from "../assets/faces/chanti.webp";
import chethan from "../assets/faces/chethan.webp";
import durga from "../assets/faces/durga.webp";
import gowri from "../assets/faces/gowri.webp";
import hasini from "../assets/faces/hasini.webp";
import kanaka from "../assets/faces/kanaka.webp";
import kavya from "../assets/faces/kavya.webp";
import lakshmi from "../assets/faces/lakshmi.webp";
import manjula from "../assets/faces/manjula.webp";
import munemma from "../assets/faces/munemma.webp";
import muniraju from "../assets/faces/muniraju.webp";
import nitya from "../assets/faces/nitya.webp";
import obulesu from "../assets/faces/obulesu.webp";
import penchalayya from "../assets/faces/penchalayya.webp";
import priya from "../assets/faces/priya.webp";
import raju from "../assets/faces/raju.webp";
import ramulu from "../assets/faces/ramulu.webp";
import reddeppa from "../assets/faces/reddeppa.webp";
import sravani from "../assets/faces/sravani.webp";
import srikanth from "../assets/faces/srikanth.webp";
import sujatha from "../assets/faces/sujatha.webp";
import sunny from "../assets/faces/sunny.webp";
import tanvi from "../assets/faces/tanvi.webp";
import thippesh from "../assets/faces/thippesh.webp";
import vamsi from "../assets/faces/vamsi.webp";

const faces = {
  akhil,
  appanna,
  bujji,
  chanti,
  chethan,
  durga,
  gowri,
  hasini,
  kanaka,
  kavya,
  lakshmi,
  manjula,
  munemma,
  muniraju,
  nitya,
  obulesu,
  penchalayya,
  priya,
  raju,
  ramulu,
  reddeppa,
  sravani,
  srikanth,
  sujatha,
  sunny,
  tanvi,
  thippesh,
  vamsi,
};

/** The pictures of the hosts named in a show, at most two. */
export function facesOf(host: string) {
  return host
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((name): name is keyof typeof faces => Object.hasOwn(faces, name))
    .slice(0, 2)
    .map((name) => ({ name, picture: faces[name] }));
}
