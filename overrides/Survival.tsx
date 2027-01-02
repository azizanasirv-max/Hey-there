import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

const clamp = (v:number,a=0,b=1) => Math.max(a,Math.min(b,v));
const smooth = (v:number) => { const t=clamp(v); return t*t*(3-2*t); };

const Person: React.FC<{progress:number}> = ({progress}) => {
  const x = -1.25 + 1.25*smooth(progress);
  const y = 1.0 + 1.0*smooth(progress);
  return <group position={[x,y,0.5]} rotation={[0,0,-0.12+0.12*smooth(progress)]}>
    <mesh position={[0,0.45,0]} castShadow><capsuleGeometry args={[0.19,0.48,5,8]}/><meshStandardMaterial color="#d69b22" roughness={0.8}/></mesh>
    <mesh position={[0,0.88,0]} castShadow><sphereGeometry args={[0.18,16,12]}/><meshStandardMaterial color="#9b674b" roughness={0.9}/></mesh>
    <mesh position={[0,0.98,0.01]}><sphereGeometry args={[0.185,16,8,0,Math.PI*2,0,Math.PI*0.52]}/><meshStandardMaterial color="#292a30" roughness={1}/></mesh>
    <mesh position={[-0.27,0.42,0]} rotation={[0,0,-0.65+0.8*smooth(progress)]} castShadow><capsuleGeometry args={[0.055,0.38,4,6]}/><meshStandardMaterial color="#b47d1c"/></mesh>
    <mesh position={[0.27,0.42,0]} rotation={[0,0,0.75-0.9*smooth(progress)]} castShadow><capsuleGeometry args={[0.055,0.38,4,6]}/><meshStandardMaterial color="#b47d1c"/></mesh>
    <mesh position={[-0.12,-0.05,0]} rotation={[0,0,0.08]}><capsuleGeometry args={[0.07,0.42,4,6]}/><meshStandardMaterial color="#252a32"/></mesh>
    <mesh position={[0.12,-0.05,0]} rotation={[0,0,-0.08]}><capsuleGeometry args={[0.07,0.42,4,6]}/><meshStandardMaterial color="#252a32"/></mesh>
  </group>;
};

const Street: React.FC = () => {
  const f=useCurrentFrame();
  const rise=smooth((f-30)/170);
  const wave=smooth((f-52)/42);
  return <>
    <color attach="background" args={["#182936"]}/>
    <fog attach="fog" args={["#263c48",9,34]}/>
    <ambientLight intensity={0.75}/>
    <directionalLight position={[-5,10,5]} intensity={2.2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024}/>
    <pointLight position={[0,5,1]} intensity={85} distance={18} color="#ffbd72"/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.1,-3]} receiveShadow><planeGeometry args={[12,42]}/><meshStandardMaterial color="#303b40" roughness={0.95}/></mesh>
    {[-1,1].map((side)=> <group key={side} position={[side*3.3,0,-5]}>
      {[0,1,2,3].map((i)=><group key={i} position={[0,0,-i*7]}>
        <mesh position={[0,2.8,0]} castShadow receiveShadow><boxGeometry args={[3.3,5.6,6.5]}/><meshStandardMaterial color={side===-1?"#777d7b":"#6b777d"} roughness={1}/></mesh>
        {[-1,0,1].map((wx)=><mesh key={wx} position={[wx*0.85,3.5,3.27]}><boxGeometry args={[0.48,0.72,0.04]}/><meshStandardMaterial color="#f3b96f" emissive="#b96a26" emissiveIntensity={0.45}/></mesh>)}
        <mesh position={[0,0.15,3.29]}><boxGeometry args={[1.1,1.2,0.06]}/><meshStandardMaterial color="#30373a"/></mesh>
      </group>)}
    </group>)}
    <group position={[0,0.45,2.0]}>
      <mesh position={[0,0.42,0]} castShadow><boxGeometry args={[2.4,0.85,4.2]}/><meshStandardMaterial color="#9b3c32" metalness={0.25} roughness={0.55}/></mesh>
      <mesh position={[0,1.0,-0.1]}><boxGeometry args={[2.05,0.5,1.5]}/><meshStandardMaterial color="#8fc0c9" metalness={0.3} roughness={0.2}/></mesh>
      {[ -1,1 ].map(s=>[-1,1].map(z=><mesh key={s+":"+z} position={[s*1.15,0.12,z*1.4]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[0.32,0.32,0.16,16]}/><meshStandardMaterial color="#171a1c"/></mesh>))}
    </group>
    <mesh position={[0,-0.02+rise*1.9,-7]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[10,36]}/><meshStandardMaterial color="#277c91" metalness={0.35} roughness={0.22} transparent opacity={0.9}/></mesh>
    <mesh position={[0,0.7+wave*1.6,-12+wave*3]} rotation={[0,0,0]}><boxGeometry args={[8,2.8,1.1]}/><meshStandardMaterial color="#2d91a5" transparent opacity={0.82} roughness={0.2}/></mesh>
    {Array.from({length:16},(_,i)=><mesh key={i} position={[(i%4-1.5)*1.7,0.25+rise*1.7,-10-Math.floor(i/4)*4+(f*0.018%3)]} rotation={[0,0,Math.sin(i*4)*0.08]}><boxGeometry args={[0.75,0.08,0.12]}/><meshStandardMaterial color="#b7dfe0" emissive="#6aaab7" emissiveIntensity={0.3}/></mesh>)}
    <Person progress={clamp((f-95)/115)}/>
  </>;
};

const CameraRig: React.FC = () => {
  const f=useCurrentFrame();
  const {camera}=useThree();
  const push=smooth(f/210);
  camera.position.set(6.8-2.4*push,5.4-1.1*push,12.5-3.2*push);
  camera.lookAt(0,1.1+0.35*push,-3.3);
  if (camera instanceof THREE.PerspectiveCamera) camera.fov=42-4*push;
  camera.updateProjectionMatrix();
  return null;
};

const Scene: React.FC = () => {
  const f=useCurrentFrame();
  return <><CameraRig/><Street/></>;
};

export const SurvivalShort: React.FC = () => (
  <AbsoluteFill style={{backgroundColor:"#182936"}}>
    <ThreeCanvas width={1080} height={1920} shadows camera={{fov:42,near:0.1,far:100,position:[6.8,5.4,12.5]}} gl={{antialias:true,alpha:false}}>
      <Scene/>
    </ThreeCanvas>
    <AbsoluteFill style={{justifyContent:"flex-start",alignItems:"center",paddingTop:110,pointerEvents:"none"}}>
      <div style={{fontFamily:"Arial, sans-serif",fontWeight:900,fontSize:76,letterSpacing:7,color:"#fff",textShadow:"0 5px 22px #000",textAlign:"center"}}>NO WAY OUT</div>
      <div style={{fontFamily:"Arial, sans-serif",fontWeight:700,fontSize:28,letterSpacing:5,color:"#f4c078",marginTop:10}}>THE FLOOD IS RISING</div>
    </AbsoluteFill>
  </AbsoluteFill>
);
