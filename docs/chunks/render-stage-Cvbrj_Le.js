import{$ as e,A as t,B as n,C as r,D as i,E as a,G as o,H as s,I as c,J as l,K as u,L as d,M as f,N as p,O as m,P as h,Q as g,R as _,S as v,T as y,U as b,V as x,W as S,Y as C,Z as w,_ as T,_t as E,a as D,at as O,b as k,c as ee,ct as A,d as te,dt as ne,et as j,f as re,ft as ie,g as ae,gt as oe,h as se,ht as ce,i as le,j as ue,k as de,l as fe,m as M,mt as pe,n as me,nt as N,o as he,ot as ge,p as _e,pt as et,q as tt,r as nt,rt,s as it,st as at,t as ot,tt as st,u as ct,ut as lt,v as ut,x as dt,y as ft,z as pt}from"./three-DVZSgYt6.js";import{$ as mt,$n as ht,C as gt,Ct as _t,Dt as P,E as en,Et as F,Fn as tn,Ft as nn,G as rn,Gn as an,Hn as on,Ht as sn,J as cn,Jn as ln,Kt as un,Mn as dn,N as fn,Ot as pn,P as mn,Pn as hn,R as gn,Rn as _n,St as er,T as tr,U as nr,W as rr,Wn as ir,Wt as ar,Yn as or,Zt as I,ar as sr,br as cr,c as lr,d as L,gt as ur,h as dr,kr as R,kt as fr,lr as pr,lt as mr,m as hr,mt as gr,nn as _r,nt as ei,o as ti,or as ni,pt as ri,tt as ii,u as z,ut as ai,v as B,vr as V,wt as H,yr as U}from"./core-DrUTGnEK.js";import{a as oi,f as si,i as ci,l as li,m as ui,n as di,p as fi,r as pi,s as mi,t as hi,u as gi}from"./elbow-PVxZca2I.js";var W={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,cube_uv_reflection_fragment:`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:`gl_FragColor = linearToOutputTexel( gl_FragColor );`,colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distanceRGBA_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distanceRGBA_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},G={common:{diffuse:{value:/*@__PURE__*/ new B(0xffffff)},opacity:{value:1},map:{value:null},mapTransform:{value:/*@__PURE__*/ new F},alphaMap:{value:null},alphaMapTransform:{value:/*@__PURE__*/ new F},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:/*@__PURE__*/ new F}},envmap:{envMap:{value:null},envMapRotation:{value:/*@__PURE__*/ new F},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:/*@__PURE__*/ new F}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:/*@__PURE__*/ new F}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:/*@__PURE__*/ new F},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:/*@__PURE__*/ new F},normalScale:{value:/*@__PURE__*/ new V(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:/*@__PURE__*/ new F},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:/*@__PURE__*/ new F}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:/*@__PURE__*/ new F}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:/*@__PURE__*/ new F}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:/*@__PURE__*/ new B(0xffffff)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:/*@__PURE__*/ new B(0xffffff)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:/*@__PURE__*/ new F},alphaTest:{value:0},uvTransform:{value:/*@__PURE__*/ new F}},sprite:{diffuse:{value:/*@__PURE__*/ new B(0xffffff)},opacity:{value:1},center:{value:/*@__PURE__*/ new V(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:/*@__PURE__*/ new F},alphaMap:{value:null},alphaMapTransform:{value:/*@__PURE__*/ new F},alphaTest:{value:0}}},_i={basic:{uniforms:/*@__PURE__*/ R([G.common,G.specularmap,G.envmap,G.aomap,G.lightmap,G.fog]),vertexShader:W.meshbasic_vert,fragmentShader:W.meshbasic_frag},lambert:{uniforms:/*@__PURE__*/ R([G.common,G.specularmap,G.envmap,G.aomap,G.lightmap,G.emissivemap,G.bumpmap,G.normalmap,G.displacementmap,G.fog,G.lights,{emissive:{value:/*@__PURE__*/ new B(0)}}]),vertexShader:W.meshlambert_vert,fragmentShader:W.meshlambert_frag},phong:{uniforms:/*@__PURE__*/ R([G.common,G.specularmap,G.envmap,G.aomap,G.lightmap,G.emissivemap,G.bumpmap,G.normalmap,G.displacementmap,G.fog,G.lights,{emissive:{value:/*@__PURE__*/ new B(0)},specular:{value:/*@__PURE__*/ new B(1118481)},shininess:{value:30}}]),vertexShader:W.meshphong_vert,fragmentShader:W.meshphong_frag},standard:{uniforms:/*@__PURE__*/ R([G.common,G.envmap,G.aomap,G.lightmap,G.emissivemap,G.bumpmap,G.normalmap,G.displacementmap,G.roughnessmap,G.metalnessmap,G.fog,G.lights,{emissive:{value:/*@__PURE__*/ new B(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:W.meshphysical_vert,fragmentShader:W.meshphysical_frag},toon:{uniforms:/*@__PURE__*/ R([G.common,G.aomap,G.lightmap,G.emissivemap,G.bumpmap,G.normalmap,G.displacementmap,G.gradientmap,G.fog,G.lights,{emissive:{value:/*@__PURE__*/ new B(0)}}]),vertexShader:W.meshtoon_vert,fragmentShader:W.meshtoon_frag},matcap:{uniforms:/*@__PURE__*/ R([G.common,G.bumpmap,G.normalmap,G.displacementmap,G.fog,{matcap:{value:null}}]),vertexShader:W.meshmatcap_vert,fragmentShader:W.meshmatcap_frag},points:{uniforms:/*@__PURE__*/ R([G.points,G.fog]),vertexShader:W.points_vert,fragmentShader:W.points_frag},dashed:{uniforms:/*@__PURE__*/ R([G.common,G.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:W.linedashed_vert,fragmentShader:W.linedashed_frag},depth:{uniforms:/*@__PURE__*/ R([G.common,G.displacementmap]),vertexShader:W.depth_vert,fragmentShader:W.depth_frag},normal:{uniforms:/*@__PURE__*/ R([G.common,G.bumpmap,G.normalmap,G.displacementmap,{opacity:{value:1}}]),vertexShader:W.meshnormal_vert,fragmentShader:W.meshnormal_frag},sprite:{uniforms:/*@__PURE__*/ R([G.sprite,G.fog]),vertexShader:W.sprite_vert,fragmentShader:W.sprite_frag},background:{uniforms:{uvTransform:{value:/*@__PURE__*/ new F},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:W.background_vert,fragmentShader:W.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:/*@__PURE__*/ new F}},vertexShader:W.backgroundCube_vert,fragmentShader:W.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:W.cube_vert,fragmentShader:W.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:W.equirect_vert,fragmentShader:W.equirect_frag},distanceRGBA:{uniforms:/*@__PURE__*/ R([G.common,G.displacementmap,{referencePosition:{value:/*@__PURE__*/ new U},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:W.distanceRGBA_vert,fragmentShader:W.distanceRGBA_frag},shadow:{uniforms:/*@__PURE__*/ R([G.lights,G.fog,{color:{value:/*@__PURE__*/ new B(0)},opacity:{value:1}}]),vertexShader:W.shadow_vert,fragmentShader:W.shadow_frag}};_i.physical={uniforms:/*@__PURE__*/ R([_i.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:/*@__PURE__*/ new F},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:/*@__PURE__*/ new F},clearcoatNormalScale:{value:/*@__PURE__*/ new V(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:/*@__PURE__*/ new F},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:/*@__PURE__*/ new F},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:/*@__PURE__*/ new F},sheen:{value:0},sheenColor:{value:/*@__PURE__*/ new B(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:/*@__PURE__*/ new F},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:/*@__PURE__*/ new F},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:/*@__PURE__*/ new F},transmissionSamplerSize:{value:/*@__PURE__*/ new V},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:/*@__PURE__*/ new F},attenuationDistance:{value:0},attenuationColor:{value:/*@__PURE__*/ new B(0)},specularColor:{value:/*@__PURE__*/ new B(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:/*@__PURE__*/ new F},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:/*@__PURE__*/ new F},anisotropyVector:{value:/*@__PURE__*/ new V},anisotropyMap:{value:null},anisotropyMapTransform:{value:/*@__PURE__*/ new F}}]),vertexShader:W.meshphysical_vert,fragmentShader:W.meshphysical_frag};var ea=(1+Math.sqrt(5))/2,ta=1/ea;-ea,-ta,-ta;var na=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),K=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),ra=class extends sn{constructor(e){super(),this.weight=0,this.isBinary=!1,this.overrideBlink=`none`,this.overrideLookAt=`none`,this.overrideMouth=`none`,this._binds=[],this.name=`VRMExpression_${e}`,this.expressionName=e,this.type=`VRMExpression`,this.visible=!1}get binds(){return this._binds}get overrideBlinkAmount(){return this.overrideBlink===`block`?+(0<this.outputWeight):this.overrideBlink===`blend`?this.outputWeight:0}get overrideLookAtAmount(){return this.overrideLookAt===`block`?+(0<this.outputWeight):this.overrideLookAt===`blend`?this.outputWeight:0}get overrideMouthAmount(){return this.overrideMouth===`block`?+(0<this.outputWeight):this.overrideMouth===`blend`?this.outputWeight:0}get outputWeight(){return this.isBinary?+(this.weight>.5):this.weight}addBind(e){this._binds.push(e)}deleteBind(e){let t=this._binds.indexOf(e);t>=0&&this._binds.splice(t,1)}applyWeight(e){let t=this.outputWeight;t*=e?.multiplier??1,this.isBinary&&t<1&&(t=0),this._binds.forEach(e=>e.applyWeight(t))}clearAppliedWeight(){this._binds.forEach(e=>e.clearAppliedWeight())}};function ia(e,t,n){let r=e.parser.json,i=r.nodes?.[t];if(i==null)return console.warn(`extractPrimitivesInternal: Attempt to use nodes[${t}] of glTF but the node doesn't exist`),null;let a=i.mesh;if(a==null)return null;let o=r.meshes?.[a];if(o==null)return console.warn(`extractPrimitivesInternal: Attempt to use meshes[${a}] of glTF but the mesh doesn't exist`),null;let s=o.primitives.length,c=[];return n.traverse(e=>{c.length<s&&e.isMesh&&c.push(e)}),c}function aa(e,t){return K(this,null,function*(){return ia(e,t,yield e.parser.getDependency(`node`,t))})}function oa(e){return K(this,null,function*(){let t=yield e.parser.getDependencies(`node`),n=/* @__PURE__ */ new Map;return t.forEach((t,r)=>{let i=ia(e,r,t);i!=null&&n.set(r,i)}),n})}var sa={Aa:`aa`,Ih:`ih`,Ou:`ou`,Ee:`ee`,Oh:`oh`,Blink:`blink`,Happy:`happy`,Angry:`angry`,Sad:`sad`,Relaxed:`relaxed`,LookUp:`lookUp`,Surprised:`surprised`,LookDown:`lookDown`,LookLeft:`lookLeft`,LookRight:`lookRight`,BlinkLeft:`blinkLeft`,BlinkRight:`blinkRight`,Neutral:`neutral`};function ca(e){return Math.max(Math.min(e,1),0)}var la=class e{constructor(){this.blinkExpressionNames=[`blink`,`blinkLeft`,`blinkRight`],this.lookAtExpressionNames=[`lookLeft`,`lookRight`,`lookUp`,`lookDown`],this.mouthExpressionNames=[`aa`,`ee`,`ih`,`oh`,`ou`],this._expressions=[],this._expressionMap={}}get expressions(){return this._expressions.concat()}get expressionMap(){return Object.assign({},this._expressionMap)}get presetExpressionMap(){let e={},t=new Set(Object.values(sa));return Object.entries(this._expressionMap).forEach(([n,r])=>{t.has(n)&&(e[n]=r)}),e}get customExpressionMap(){let e={},t=new Set(Object.values(sa));return Object.entries(this._expressionMap).forEach(([n,r])=>{t.has(n)||(e[n]=r)}),e}copy(e){return this._expressions.concat().forEach(e=>{this.unregisterExpression(e)}),e._expressions.forEach(e=>{this.registerExpression(e)}),this.blinkExpressionNames=e.blinkExpressionNames.concat(),this.lookAtExpressionNames=e.lookAtExpressionNames.concat(),this.mouthExpressionNames=e.mouthExpressionNames.concat(),this}clone(){return new e().copy(this)}getExpression(e){return this._expressionMap[e]??null}registerExpression(e){this._expressions.push(e),this._expressionMap[e.expressionName]=e}unregisterExpression(e){let t=this._expressions.indexOf(e);t===-1&&console.warn(`VRMExpressionManager: The specified expressions is not registered`),this._expressions.splice(t,1),delete this._expressionMap[e.expressionName]}getValue(e){return this.getExpression(e)?.weight??null}setValue(e,t){let n=this.getExpression(e);n&&(n.weight=ca(t))}resetValues(){this._expressions.forEach(e=>{e.weight=0})}getExpressionTrackName(e){let t=this.getExpression(e);return t?`${t.name}.weight`:null}update(){let e=this._calculateWeightMultipliers();this._expressions.forEach(e=>{e.clearAppliedWeight()}),this._expressions.forEach(t=>{let n=1,r=t.expressionName;this.blinkExpressionNames.indexOf(r)!==-1&&(n*=e.blink),this.lookAtExpressionNames.indexOf(r)!==-1&&(n*=e.lookAt),this.mouthExpressionNames.indexOf(r)!==-1&&(n*=e.mouth),t.applyWeight({multiplier:n})})}_calculateWeightMultipliers(){let e=1,t=1,n=1;return this._expressions.forEach(r=>{e-=r.overrideBlinkAmount,t-=r.overrideLookAtAmount,n-=r.overrideMouthAmount}),e=Math.max(0,e),t=Math.max(0,t),n=Math.max(0,n),{blink:e,lookAt:t,mouth:n}}},ua={Color:`color`,EmissionColor:`emissionColor`,ShadeColor:`shadeColor`,MatcapColor:`matcapColor`,RimColor:`rimColor`,OutlineColor:`outlineColor`},da={_Color:ua.Color,_EmissionColor:ua.EmissionColor,_ShadeColor:ua.ShadeColor,_RimColor:ua.RimColor,_OutlineColor:ua.OutlineColor},fa=new B,pa=class e{constructor({material:e,type:t,targetValue:n,targetAlpha:r}){this.material=e,this.type=t,this.targetValue=n,this.targetAlpha=r??1;let i=this._initColorBindState(),a=this._initAlphaBindState();this._state={color:i,alpha:a}}applyWeight(e){let{color:t,alpha:n}=this._state;if(t!=null){let{propertyName:n,deltaValue:r}=t;this.material[n]?.add(fa.copy(r).multiplyScalar(e))}if(n!=null){let{propertyName:t,deltaValue:r}=n;this.material[t]!=null&&(this.material[t]+=r*e)}}clearAppliedWeight(){let{color:e,alpha:t}=this._state;if(e!=null){let{propertyName:t,initialValue:n}=e;this.material[t]?.copy(n)}if(t!=null){let{propertyName:e,initialValue:n}=t;this.material[e]!=null&&(this.material[e]=n)}}_initColorBindState(){let{material:e,type:t,targetValue:n}=this,r=this._getPropertyNameMap()?.[t]?.[0]??null;if(r==null)return console.warn(`Tried to add a material color bind to the material ${e.name??`(no name)`}, the type ${t} but the material or the type is not supported.`),null;let i=e[r].clone();return{propertyName:r,initialValue:i,deltaValue:new B(n.r-i.r,n.g-i.g,n.b-i.b)}}_initAlphaBindState(){let{material:e,type:t,targetAlpha:n}=this,r=this._getPropertyNameMap()?.[t]?.[1]??null;if(r==null&&n!==1)return console.warn(`Tried to add a material alpha bind to the material ${e.name??`(no name)`}, the type ${t} but the material or the type does not support alpha.`),null;if(r==null)return null;let i=e[r];return{propertyName:r,initialValue:i,deltaValue:n-i}}_getPropertyNameMap(){return Object.entries(e._propertyNameMapMap).find(([e])=>this.material[e]===!0)?.[1]??null}};pa._propertyNameMapMap={isMeshStandardMaterial:{color:[`color`,`opacity`],emissionColor:[`emissive`,null]},isMeshBasicMaterial:{color:[`color`,`opacity`]},isMToonMaterial:{color:[`color`,`opacity`],emissionColor:[`emissive`,null],outlineColor:[`outlineColorFactor`,null],matcapColor:[`matcapFactor`,null],rimColor:[`parametricRimColorFactor`,null],shadeColor:[`shadeColorFactor`,null]}};var ma=pa,ha=class{constructor({primitives:e,index:t,weight:n}){this.primitives=e,this.index=t,this.weight=n}applyWeight(e){this.primitives.forEach(t=>{t.morphTargetInfluences?.[this.index]!=null&&(t.morphTargetInfluences[this.index]+=this.weight*e)})}clearAppliedWeight(){this.primitives.forEach(e=>{e.morphTargetInfluences?.[this.index]!=null&&(e.morphTargetInfluences[this.index]=0)})}},ga=new V,_a=class e{constructor({material:t,scale:n,offset:r}){this.material=t,this.scale=n,this.offset=r;let i=Object.entries(e._propertyNamesMap).find(([e])=>t[e]===!0)?.[1];i==null?(console.warn(`Tried to add a texture transform bind to the material ${t.name??`(no name)`} but the material is not supported.`),this._properties=[]):(this._properties=[],i.forEach(e=>{let i=t[e]?.clone();if(!i)return null;t[e]=i;let a=i.offset.clone(),o=i.repeat.clone(),s=r.clone().sub(a),c=n.clone().sub(o);this._properties.push({name:e,initialOffset:a,deltaOffset:s,initialScale:o,deltaScale:c})}))}applyWeight(e){this._properties.forEach(t=>{let n=this.material[t.name];n!==void 0&&(n.offset.add(ga.copy(t.deltaOffset).multiplyScalar(e)),n.repeat.add(ga.copy(t.deltaScale).multiplyScalar(e)))})}clearAppliedWeight(){this._properties.forEach(e=>{let t=this.material[e.name];t!==void 0&&(t.offset.copy(e.initialOffset),t.repeat.copy(e.initialScale))})}};_a._propertyNamesMap={isMeshStandardMaterial:[`map`,`emissiveMap`,`bumpMap`,`normalMap`,`displacementMap`,`roughnessMap`,`metalnessMap`,`alphaMap`],isMeshBasicMaterial:[`map`,`specularMap`,`alphaMap`],isMToonMaterial:[`map`,`normalMap`,`emissiveMap`,`shadeMultiplyTexture`,`rimMultiplyTexture`,`outlineWidthMultiplyTexture`,`uvAnimationMaskTexture`]};var eo=_a,to=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),no=class e{get name(){return`VRMExpressionLoaderPlugin`}constructor(e){this.parser=e}afterRoot(e){return K(this,null,function*(){e.userData.vrmExpressionManager=yield this._import(e)})}_import(e){return K(this,null,function*(){return(yield this._v1Import(e))||(yield this._v0Import(e))||null})}_v1Import(e){return K(this,null,function*(){let t=this.parser.json;if(t.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let n=t.extensions?.VRMC_vrm;if(!n)return null;let r=n.specVersion;if(!to.has(r))return console.warn(`VRMExpressionLoaderPlugin: Unknown VRMC_vrm specVersion "${r}"`),null;let i=n.expressions;if(!i)return null;let a=new Set(Object.values(sa)),o=/* @__PURE__ */ new Map;i.preset!=null&&Object.entries(i.preset).forEach(([e,t])=>{if(t!=null){if(!a.has(e)){console.warn(`VRMExpressionLoaderPlugin: Unknown preset name "${e}" detected. Ignoring the expression`);return}o.set(e,t)}}),i.custom!=null&&Object.entries(i.custom).forEach(([e,t])=>{a.has(e)?console.warn(`VRMExpressionLoaderPlugin: Custom expression cannot have preset name "${e}". Ignoring the expression`):o.set(e,t)});let s=new la;return yield Promise.all(Array.from(o.entries()).map(t=>K(this,[t],function*([t,n]){var r,i,a;let o=new ra(t);if(e.scene.add(o),o.isBinary=n.isBinary??!1,o.overrideBlink=n.overrideBlink??`none`,o.overrideLookAt=n.overrideLookAt??`none`,o.overrideMouth=n.overrideMouth??`none`,(r=n.morphTargetBinds)==null||r.forEach(t=>K(this,null,function*(){if(t.node===void 0||t.index===void 0)return;let r=yield aa(e,t.node),i=t.index;r.every(e=>Array.isArray(e.morphTargetInfluences)&&i<e.morphTargetInfluences.length)?o.addBind(new ha({primitives:r,index:i,weight:t.weight??1})):console.warn(`VRMExpressionLoaderPlugin: ${n.name} attempts to index morph #${i} but not found.`)})),n.materialColorBinds||n.textureTransformBinds){let t=[];e.scene.traverse(e=>{let n=e.material;n&&(Array.isArray(n)?t.push(...n):t.push(n))}),(i=n.materialColorBinds)==null||i.forEach(e=>K(this,null,function*(){t.filter(t=>{let n=this.parser.associations.get(t)?.materials;return e.material===n}).forEach(t=>{o.addBind(new ma({material:t,type:e.type,targetValue:new B().fromArray(e.targetValue),targetAlpha:e.targetValue[3]}))})})),(a=n.textureTransformBinds)==null||a.forEach(e=>K(this,null,function*(){t.filter(t=>{let n=this.parser.associations.get(t)?.materials;return e.material===n}).forEach(t=>{o.addBind(new eo({material:t,offset:new V().fromArray(e.offset??[0,0]),scale:new V().fromArray(e.scale??[1,1])}))})}))}s.registerExpression(o)}))),s})}_v0Import(t){return K(this,null,function*(){let n=this.parser.json,r=n.extensions?.VRM;if(!r)return null;let i=r.blendShapeMaster;if(!i)return null;let a=new la,o=i.blendShapeGroups;if(!o)return a;let s=/* @__PURE__ */ new Set;return yield Promise.all(o.map(r=>K(this,null,function*(){let i=r.presetName,o=(i!=null&&e.v0v1PresetNameMap[i]||null)??r.name;if(o==null){console.warn(`VRMExpressionLoaderPlugin: One of custom expressions has no name. Ignoring the expression`);return}if(s.has(o)){console.warn(`VRMExpressionLoaderPlugin: An expression preset ${i} has duplicated entries. Ignoring the expression`);return}s.add(o);let c=new ra(o);t.scene.add(c),c.isBinary=r.isBinary??!1,r.binds&&r.binds.forEach(e=>K(this,null,function*(){var i;if(e.mesh===void 0||e.index===void 0)return;let a=[];if((i=n.nodes)==null||i.forEach((t,n)=>{t.mesh===e.mesh&&a.push(n)}),a.length===0){console.warn(`VRMExpressionLoaderPlugin: ${r.name} attempts to bind a morph target to the mesh #${e.mesh} but the mesh is not found or not used in the scene. Ignoring the bind.`);return}let o=e.index;yield Promise.all(a.map(n=>K(this,null,function*(){let i=yield aa(t,n);i.every(e=>Array.isArray(e.morphTargetInfluences)&&o<e.morphTargetInfluences.length)?c.addBind(new ha({primitives:i,index:o,weight:.01*(e.weight??100)})):console.warn(`VRMExpressionLoaderPlugin: ${r.name} attempts to index ${o}th morph but not found.`)})))}));let l=r.materialValues;l&&l.length!==0&&l.forEach(e=>{if(e.materialName===void 0||e.propertyName===void 0||e.targetValue===void 0)return;let n=[];t.scene.traverse(t=>{if(t.material){let r=t.material;Array.isArray(r)?n.push(...r.filter(t=>(t.name===e.materialName||t.name===e.materialName+` (Outline)`)&&n.indexOf(t)===-1)):r.name===e.materialName&&n.indexOf(r)===-1&&n.push(r)}});let r=e.propertyName;n.forEach(t=>{if(r===`_MainTex_ST`){let n=new V(e.targetValue[0],e.targetValue[1]),r=new V(e.targetValue[2],e.targetValue[3]);r.y=1-r.y-n.y,c.addBind(new eo({material:t,scale:n,offset:r}));return}let n=da[r];n?c.addBind(new ma({material:t,type:n,targetValue:new B().fromArray(e.targetValue),targetAlpha:e.targetValue[3]})):console.warn(r+` is not supported`)})}),a.registerExpression(c)}))),a})}};no.v0v1PresetNameMap={a:`aa`,e:`ee`,i:`ih`,o:`oh`,u:`ou`,blink:`blink`,joy:`happy`,angry:`angry`,sorrow:`sad`,fun:`relaxed`,lookup:`lookUp`,lookdown:`lookDown`,lookleft:`lookLeft`,lookright:`lookRight`,blink_l:`blinkLeft`,blink_r:`blinkRight`,neutral:`neutral`};var ro=no,io=class e{constructor(t,n){this._firstPersonOnlyLayer=e.DEFAULT_FIRSTPERSON_ONLY_LAYER,this._thirdPersonOnlyLayer=e.DEFAULT_THIRDPERSON_ONLY_LAYER,this._initializedLayers=!1,this.humanoid=t,this.meshAnnotations=n}copy(e){if(this.humanoid!==e.humanoid)throw Error(`VRMFirstPerson: humanoid must be same in order to copy`);return this.meshAnnotations=e.meshAnnotations.map(e=>({meshes:e.meshes.concat(),type:e.type})),this}clone(){return new e(this.humanoid,this.meshAnnotations).copy(this)}get firstPersonOnlyLayer(){return this._firstPersonOnlyLayer}get thirdPersonOnlyLayer(){return this._thirdPersonOnlyLayer}setup({firstPersonOnlyLayer:t=e.DEFAULT_FIRSTPERSON_ONLY_LAYER,thirdPersonOnlyLayer:n=e.DEFAULT_THIRDPERSON_ONLY_LAYER}={}){this._initializedLayers||=(this._firstPersonOnlyLayer=t,this._thirdPersonOnlyLayer=n,this.meshAnnotations.forEach(e=>{e.meshes.forEach(t=>{e.type===`firstPersonOnly`?(t.layers.set(this._firstPersonOnlyLayer),t.traverse(e=>e.layers.set(this._firstPersonOnlyLayer))):e.type===`thirdPersonOnly`?(t.layers.set(this._thirdPersonOnlyLayer),t.traverse(e=>e.layers.set(this._thirdPersonOnlyLayer))):e.type===`auto`&&this._createHeadlessModel(t)})}),!0)}_excludeTriangles(e,t,n,r){let i=0;if(t!=null&&t.length>0)for(let a=0;a<e.length;a+=3){let o=e[a],s=e[a+1],c=e[a+2],l=t[o],u=n[o];if(l[0]>0&&r.includes(u[0])||l[1]>0&&r.includes(u[1])||l[2]>0&&r.includes(u[2])||l[3]>0&&r.includes(u[3]))continue;let d=t[s],f=n[s];if(d[0]>0&&r.includes(f[0])||d[1]>0&&r.includes(f[1])||d[2]>0&&r.includes(f[2])||d[3]>0&&r.includes(f[3]))continue;let p=t[c],m=n[c];p[0]>0&&r.includes(m[0])||p[1]>0&&r.includes(m[1])||p[2]>0&&r.includes(m[2])||p[3]>0&&r.includes(m[3])||(e[i++]=o,e[i++]=s,e[i++]=c)}return i}_createErasedMesh(e,t){let n=new or(e.geometry.clone(),e.material);n.name=`${e.name}(erase)`,n.frustumCulled=e.frustumCulled,n.layers.set(this._firstPersonOnlyLayer);let r=n.geometry,i=r.getAttribute(`skinIndex`),a=i instanceof nr?[]:i.array,o=[];for(let e=0;e<a.length;e+=4)o.push([a[e],a[e+1],a[e+2],a[e+3]]);let s=r.getAttribute(`skinWeight`),c=s instanceof nr?[]:s.array,l=[];for(let e=0;e<c.length;e+=4)l.push([c[e],c[e+1],c[e+2],c[e+3]]);let u=r.getIndex();if(!u)throw Error(`The geometry doesn't have an index buffer`);let d=Array.from(u.array),f=this._excludeTriangles(d,l,o,t),p=[];for(let e=0;e<f;e++)p[e]=d[e];return r.setIndex(p),e.onBeforeRender&&(n.onBeforeRender=e.onBeforeRender),n.bind(new ln(e.skeleton.bones,e.skeleton.boneInverses),new P),n}_createHeadlessModelForSkinnedMesh(e,t){let n=[];if(t.skeleton.bones.forEach((e,t)=>{this._isEraseTarget(e)&&n.push(t)}),!n.length){t.layers.enable(this._thirdPersonOnlyLayer),t.layers.enable(this._firstPersonOnlyLayer);return}t.layers.set(this._thirdPersonOnlyLayer);let r=this._createErasedMesh(t,n);e.add(r)}_createHeadlessModel(e){if(e.type===`Group`){if(e.layers.set(this._thirdPersonOnlyLayer),this._isEraseTarget(e))e.traverse(e=>e.layers.set(this._thirdPersonOnlyLayer));else{let t=new rr;t.name=`_headless_${e.name}`,t.layers.set(this._firstPersonOnlyLayer),e.parent.add(t),e.children.filter(e=>e.type===`SkinnedMesh`).forEach(e=>{let n=e;this._createHeadlessModelForSkinnedMesh(t,n)})}}else if(e.type===`SkinnedMesh`){let t=e;this._createHeadlessModelForSkinnedMesh(e.parent,t)}else this._isEraseTarget(e)&&(e.layers.set(this._thirdPersonOnlyLayer),e.traverse(e=>e.layers.set(this._thirdPersonOnlyLayer)))}_isEraseTarget(e){return e===this.humanoid.getRawBoneNode(`head`)?!0:e.parent?this._isEraseTarget(e.parent):!1}};io.DEFAULT_FIRSTPERSON_ONLY_LAYER=9,io.DEFAULT_THIRDPERSON_ONLY_LAYER=10;var ao=io,oo=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),so=class{get name(){return`VRMFirstPersonLoaderPlugin`}constructor(e){this.parser=e}afterRoot(e){return K(this,null,function*(){let t=e.userData.vrmHumanoid;if(t!==null){if(t===void 0)throw Error(`VRMFirstPersonLoaderPlugin: vrmHumanoid is undefined. VRMHumanoidLoaderPlugin have to be used first`);e.userData.vrmFirstPerson=yield this._import(e,t)}})}_import(e,t){return K(this,null,function*(){return t==null?null:(yield this._v1Import(e,t))||(yield this._v0Import(e,t))||null})}_v1Import(e,t){return K(this,null,function*(){let n=this.parser.json;if(n.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let r=n.extensions?.VRMC_vrm;if(!r)return null;let i=r.specVersion;if(!oo.has(i))return console.warn(`VRMFirstPersonLoaderPlugin: Unknown VRMC_vrm specVersion "${i}"`),null;let a=r.firstPerson,o=[],s=yield oa(e);return Array.from(s.entries()).forEach(([e,t])=>{let n=(a?.meshAnnotations)?.find(t=>t.node===e);o.push({meshes:t,type:n?.type??`auto`})}),new ao(t,o)})}_v0Import(e,t){return K(this,null,function*(){let n=this.parser.json,r=n.extensions?.VRM;if(!r)return null;let i=r.firstPerson;if(!i)return null;let a=[],o=yield oa(e);return Array.from(o.entries()).forEach(([e,t])=>{let r=n.nodes[e],o=i.meshAnnotations?i.meshAnnotations.find(e=>e.mesh===r.mesh):void 0;a.push({meshes:t,type:this._convertV0FlagToV1Type(o?.firstPersonFlag)})}),new ao(t,a)})}_convertV0FlagToV1Type(e){return e===`FirstPersonOnly`?`firstPersonOnly`:e===`ThirdPersonOnly`?`thirdPersonOnly`:e===`Both`?`both`:`auto`}},co=new U,lo=new U,uo=new I,fo=class extends rr{constructor(e){super(),this.vrmHumanoid=e,this._boneAxesMap=/* @__PURE__ */ new Map,Object.values(e.humanBones).forEach(e=>{let t=new ti(1);t.matrixAutoUpdate=!1,t.material.depthTest=!1,t.material.depthWrite=!1,this.add(t),this._boneAxesMap.set(e,t)})}dispose(){Array.from(this._boneAxesMap.values()).forEach(e=>{e.geometry.dispose(),e.material.dispose()})}updateMatrixWorld(e){Array.from(this._boneAxesMap.entries()).forEach(([e,t])=>{e.node.updateWorldMatrix(!0,!1),e.node.matrixWorld.decompose(co,uo,lo);let n=co.set(.1,.1,.1).divide(lo);t.matrix.copy(e.node.matrixWorld).scale(n)}),super.updateMatrixWorld(e)}},po=/* @__PURE__ */ `hips.spine.chest.upperChest.neck.head.leftEye.rightEye.jaw.leftUpperLeg.leftLowerLeg.leftFoot.leftToes.rightUpperLeg.rightLowerLeg.rightFoot.rightToes.leftShoulder.leftUpperArm.leftLowerArm.leftHand.rightShoulder.rightUpperArm.rightLowerArm.rightHand.leftThumbMetacarpal.leftThumbProximal.leftThumbDistal.leftIndexProximal.leftIndexIntermediate.leftIndexDistal.leftMiddleProximal.leftMiddleIntermediate.leftMiddleDistal.leftRingProximal.leftRingIntermediate.leftRingDistal.leftLittleProximal.leftLittleIntermediate.leftLittleDistal.rightThumbMetacarpal.rightThumbProximal.rightThumbDistal.rightIndexProximal.rightIndexIntermediate.rightIndexDistal.rightMiddleProximal.rightMiddleIntermediate.rightMiddleDistal.rightRingProximal.rightRingIntermediate.rightRingDistal.rightLittleProximal.rightLittleIntermediate.rightLittleDistal`.split(`.`),mo={hips:null,spine:`hips`,chest:`spine`,upperChest:`chest`,neck:`upperChest`,head:`neck`,leftEye:`head`,rightEye:`head`,jaw:`head`,leftUpperLeg:`hips`,leftLowerLeg:`leftUpperLeg`,leftFoot:`leftLowerLeg`,leftToes:`leftFoot`,rightUpperLeg:`hips`,rightLowerLeg:`rightUpperLeg`,rightFoot:`rightLowerLeg`,rightToes:`rightFoot`,leftShoulder:`upperChest`,leftUpperArm:`leftShoulder`,leftLowerArm:`leftUpperArm`,leftHand:`leftLowerArm`,rightShoulder:`upperChest`,rightUpperArm:`rightShoulder`,rightLowerArm:`rightUpperArm`,rightHand:`rightLowerArm`,leftThumbMetacarpal:`leftHand`,leftThumbProximal:`leftThumbMetacarpal`,leftThumbDistal:`leftThumbProximal`,leftIndexProximal:`leftHand`,leftIndexIntermediate:`leftIndexProximal`,leftIndexDistal:`leftIndexIntermediate`,leftMiddleProximal:`leftHand`,leftMiddleIntermediate:`leftMiddleProximal`,leftMiddleDistal:`leftMiddleIntermediate`,leftRingProximal:`leftHand`,leftRingIntermediate:`leftRingProximal`,leftRingDistal:`leftRingIntermediate`,leftLittleProximal:`leftHand`,leftLittleIntermediate:`leftLittleProximal`,leftLittleDistal:`leftLittleIntermediate`,rightThumbMetacarpal:`rightHand`,rightThumbProximal:`rightThumbMetacarpal`,rightThumbDistal:`rightThumbProximal`,rightIndexProximal:`rightHand`,rightIndexIntermediate:`rightIndexProximal`,rightIndexDistal:`rightIndexIntermediate`,rightMiddleProximal:`rightHand`,rightMiddleIntermediate:`rightMiddleProximal`,rightMiddleDistal:`rightMiddleIntermediate`,rightRingProximal:`rightHand`,rightRingIntermediate:`rightRingProximal`,rightRingDistal:`rightRingIntermediate`,rightLittleProximal:`rightHand`,rightLittleIntermediate:`rightLittleProximal`,rightLittleDistal:`rightLittleIntermediate`};function ho(e){return e.invert?e.invert():e.inverse(),e}var go=new U,_o=new I,es=class{constructor(e){this.humanBones=e,this.restPose=this.getAbsolutePose()}getAbsolutePose(){let e={};return Object.keys(this.humanBones).forEach(t=>{let n=t,r=this.getBoneNode(n);r&&(go.copy(r.position),_o.copy(r.quaternion),e[n]={position:go.toArray(),rotation:_o.toArray()})}),e}getPose(){let e={};return Object.keys(this.humanBones).forEach(t=>{let n=t,r=this.getBoneNode(n);if(!r)return;go.set(0,0,0),_o.identity();let i=this.restPose[n];i!=null&&i.position&&go.fromArray(i.position).negate(),i!=null&&i.rotation&&ho(_o.fromArray(i.rotation)),go.add(r.position),_o.premultiply(r.quaternion),e[n]={position:go.toArray(),rotation:_o.toArray()}}),e}setPose(e){Object.entries(e).forEach(([e,t])=>{let n=e,r=this.getBoneNode(n);if(!r)return;let i=this.restPose[n];i&&(t!=null&&t.position&&(r.position.fromArray(t.position),i.position&&r.position.add(go.fromArray(i.position))),t!=null&&t.rotation&&(r.quaternion.fromArray(t.rotation),i.rotation&&r.quaternion.multiply(_o.fromArray(i.rotation))))})}resetPose(){Object.entries(this.restPose).forEach(([e,t])=>{let n=this.getBoneNode(e);n&&(t!=null&&t.position&&n.position.fromArray(t.position),t!=null&&t.rotation&&n.quaternion.fromArray(t.rotation))})}getBone(e){return this.humanBones[e]??void 0}getBoneNode(e){return this.humanBones[e]?.node??null}},ts=new U,ns=new I,rs=new U,is=class e extends es{static _setupTransforms(e){let t=new sn;t.name=`VRMHumanoidRig`;let n={},r={},i={},a={};po.forEach(t=>{var o;let s=e.getBoneNode(t);if(s){let e=new U,c=new I;s.updateWorldMatrix(!0,!1),s.matrixWorld.decompose(e,c,ts),n[t]=e,r[t]=c,i[t]=s.quaternion.clone();let l=new I;(o=s.parent)==null||o.matrixWorld.decompose(ts,l,ts),a[t]=l}});let o={};return po.forEach(r=>{let i=e.getBoneNode(r);if(i){let e=n[r],a=r,s;for(;s==null&&(a=mo[a])!=null;)s=n[a];let c=new sn;c.name=`Normalized_`+i.name,(a?o[a]?.node:t).add(c),c.position.copy(e),s&&c.position.sub(s),o[r]={node:c}}}),{rigBones:o,root:t,parentWorldRotations:a,boneRotations:i}}constructor(t){let{rigBones:n,root:r,parentWorldRotations:i,boneRotations:a}=e._setupTransforms(t);super(n),this.original=t,this.root=r,this._parentWorldRotations=i,this._boneRotations=a}update(){po.forEach(e=>{let t=this.original.getBoneNode(e);if(t!=null){let n=this.getBoneNode(e),r=this._parentWorldRotations[e],i=ns.copy(r).invert(),a=this._boneRotations[e];if(t.quaternion.copy(n.quaternion).multiply(r).premultiply(i).multiply(a),e===`hips`){let e=n.getWorldPosition(rs);t.parent.updateWorldMatrix(!0,!1);let r=t.parent.matrixWorld,i=e.applyMatrix4(r.invert());t.position.copy(i)}}})}},as=class e{get restPose(){return console.warn(`VRMHumanoid: restPose is deprecated. Use either rawRestPose or normalizedRestPose instead.`),this.rawRestPose}get rawRestPose(){return this._rawHumanBones.restPose}get normalizedRestPose(){return this._normalizedHumanBones.restPose}get humanBones(){return this._rawHumanBones.humanBones}get rawHumanBones(){return this._rawHumanBones.humanBones}get normalizedHumanBones(){return this._normalizedHumanBones.humanBones}get normalizedHumanBonesRoot(){return this._normalizedHumanBones.root}constructor(e,t){this.autoUpdateHumanBones=t?.autoUpdateHumanBones??!0,this._rawHumanBones=new es(e),this._normalizedHumanBones=new is(this._rawHumanBones)}copy(e){return this.autoUpdateHumanBones=e.autoUpdateHumanBones,this._rawHumanBones=new es(e.humanBones),this._normalizedHumanBones=new is(this._rawHumanBones),this}clone(){return new e(this.humanBones,{autoUpdateHumanBones:this.autoUpdateHumanBones}).copy(this)}getAbsolutePose(){return console.warn(`VRMHumanoid: getAbsolutePose() is deprecated. Use either getRawAbsolutePose() or getNormalizedAbsolutePose() instead.`),this.getRawAbsolutePose()}getRawAbsolutePose(){return this._rawHumanBones.getAbsolutePose()}getNormalizedAbsolutePose(){return this._normalizedHumanBones.getAbsolutePose()}getPose(){return console.warn(`VRMHumanoid: getPose() is deprecated. Use either getRawPose() or getNormalizedPose() instead.`),this.getRawPose()}getRawPose(){return this._rawHumanBones.getPose()}getNormalizedPose(){return this._normalizedHumanBones.getPose()}setPose(e){return console.warn(`VRMHumanoid: setPose() is deprecated. Use either setRawPose() or setNormalizedPose() instead.`),this.setRawPose(e)}setRawPose(e){return this._rawHumanBones.setPose(e)}setNormalizedPose(e){return this._normalizedHumanBones.setPose(e)}resetPose(){return console.warn(`VRMHumanoid: resetPose() is deprecated. Use either resetRawPose() or resetNormalizedPose() instead.`),this.resetRawPose()}resetRawPose(){return this._rawHumanBones.resetPose()}resetNormalizedPose(){return this._normalizedHumanBones.resetPose()}getBone(e){return console.warn(`VRMHumanoid: getBone() is deprecated. Use either getRawBone() or getNormalizedBone() instead.`),this.getRawBone(e)}getRawBone(e){return this._rawHumanBones.getBone(e)}getNormalizedBone(e){return this._normalizedHumanBones.getBone(e)}getBoneNode(e){return console.warn(`VRMHumanoid: getBoneNode() is deprecated. Use either getRawBoneNode() or getNormalizedBoneNode() instead.`),this.getRawBoneNode(e)}getRawBoneNode(e){return this._rawHumanBones.getBoneNode(e)}getNormalizedBoneNode(e){return this._normalizedHumanBones.getBoneNode(e)}update(){this.autoUpdateHumanBones&&this._normalizedHumanBones.update()}},os={Hips:`hips`,Spine:`spine`,Head:`head`,LeftUpperLeg:`leftUpperLeg`,LeftLowerLeg:`leftLowerLeg`,LeftFoot:`leftFoot`,RightUpperLeg:`rightUpperLeg`,RightLowerLeg:`rightLowerLeg`,RightFoot:`rightFoot`,LeftUpperArm:`leftUpperArm`,LeftLowerArm:`leftLowerArm`,LeftHand:`leftHand`,RightUpperArm:`rightUpperArm`,RightLowerArm:`rightLowerArm`,RightHand:`rightHand`},ss=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),cs={leftThumbProximal:`leftThumbMetacarpal`,leftThumbIntermediate:`leftThumbProximal`,rightThumbProximal:`rightThumbMetacarpal`,rightThumbIntermediate:`rightThumbProximal`},ls=class{get name(){return`VRMHumanoidLoaderPlugin`}constructor(e,t){this.parser=e,this.helperRoot=t?.helperRoot,this.autoUpdateHumanBones=t?.autoUpdateHumanBones}afterRoot(e){return K(this,null,function*(){e.userData.vrmHumanoid=yield this._import(e)})}_import(e){return K(this,null,function*(){return(yield this._v1Import(e))||(yield this._v0Import(e))||null})}_v1Import(e){return K(this,null,function*(){let t=this.parser.json;if(t.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let n=t.extensions?.VRMC_vrm;if(!n)return null;let r=n.specVersion;if(!ss.has(r))return console.warn(`VRMHumanoidLoaderPlugin: Unknown VRMC_vrm specVersion "${r}"`),null;let i=n.humanoid;if(!i)return null;let a=i.humanBones.leftThumbIntermediate!=null||i.humanBones.rightThumbIntermediate!=null,o={};i.humanBones!=null&&(yield Promise.all(Object.entries(i.humanBones).map(e=>K(this,[e],function*([e,t]){let n=e,r=t.node;if(a){let e=cs[n];e!=null&&(n=e)}let i=yield this.parser.getDependency(`node`,r);i==null?console.warn(`A glTF node bound to the humanoid bone ${n} (index = ${r}) does not exist`):o[n]={node:i}}))));let s=new as(this._ensureRequiredBonesExist(o),{autoUpdateHumanBones:this.autoUpdateHumanBones});if(e.scene.add(s.normalizedHumanBonesRoot),this.helperRoot){let e=new fo(s);this.helperRoot.add(e),e.renderOrder=this.helperRoot.renderOrder}return s})}_v0Import(e){return K(this,null,function*(){let t=this.parser.json.extensions?.VRM;if(!t)return null;let n=t.humanoid;if(!n)return null;let r={};n.humanBones!=null&&(yield Promise.all(n.humanBones.map(e=>K(this,null,function*(){let t=e.bone,n=e.node;if(t==null||n==null)return;if(n<0){console.warn(`A glTF node index for the humanoid bone ${t} is negative (${n}), ignoring this bone.`);return}let i=yield this.parser.getDependency(`node`,n);if(i==null){console.warn(`A glTF node bound to the humanoid bone ${t} (index = ${n}) does not exist`);return}let a=cs[t]??t;r[a]==null?r[a]={node:i}:console.warn(`Multiple bone entries for ${a} detected (index = ${n}), ignoring duplicated entries.`)}))));let i=new as(this._ensureRequiredBonesExist(r),{autoUpdateHumanBones:this.autoUpdateHumanBones});if(e.scene.add(i.normalizedHumanBonesRoot),this.helperRoot){let e=new fo(i);this.helperRoot.add(e),e.renderOrder=this.helperRoot.renderOrder}return i})}_ensureRequiredBonesExist(e){let t=Object.values(os).filter(t=>e[t]==null);if(t.length>0)throw Error(`VRMHumanoidLoaderPlugin: These humanoid bones are required but not exist: ${t.join(`, `)}`);return e}},us=class extends L{constructor(){super(),this._currentTheta=0,this._currentRadius=0,this.theta=0,this.radius=0,this._currentTheta=0,this._currentRadius=0,this._attrPos=new z(/* @__PURE__ */ new Float32Array(195),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(/* @__PURE__ */ new Uint16Array(189),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1;this._currentTheta!==this.theta&&(this._currentTheta=this.theta,e=!0),this._currentRadius!==this.radius&&(this._currentRadius=this.radius,e=!0),e&&this._buildPosition()}_buildPosition(){this._attrPos.setXYZ(0,0,0,0);for(let e=0;e<64;e++){let t=e/63*this._currentTheta;this._attrPos.setXYZ(e+1,this._currentRadius*Math.sin(t),0,this._currentRadius*Math.cos(t))}this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<63;e++)this._attrIndex.setXYZ(e*3,0,e+1,e+2);this._attrIndex.needsUpdate=!0}},ds=class extends L{constructor(){super(),this.radius=0,this._currentRadius=0,this.tail=new U,this._currentTail=new U,this._attrPos=new z(/* @__PURE__ */ new Float32Array(294),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(/* @__PURE__ */ new Uint16Array(194),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1;this._currentRadius!==this.radius&&(this._currentRadius=this.radius,e=!0),this._currentTail.equals(this.tail)||(this._currentTail.copy(this.tail),e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<32;e++){let t=e/16*Math.PI;this._attrPos.setXYZ(e,Math.cos(t),Math.sin(t),0),this._attrPos.setXYZ(32+e,0,Math.cos(t),Math.sin(t)),this._attrPos.setXYZ(64+e,Math.sin(t),0,Math.cos(t))}this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.setXYZ(96,0,0,0),this._attrPos.setXYZ(97,this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(64+e*2,32+e,32+t),this._attrIndex.setXY(128+e*2,64+e,64+t)}this._attrIndex.setXY(192,96,97),this._attrIndex.needsUpdate=!0}},fs=new I,ps=new I,ms=new U,hs=new U,gs=Math.sqrt(2)/2,_s=new I(0,0,-gs,gs),ec=new U(0,1,0),tc=class extends rr{constructor(e){super(),this.matrixAutoUpdate=!1,this.vrmLookAt=e;{let e=new us;e.radius=.5;let t=new fr({color:65280,transparent:!0,opacity:.5,side:2,depthTest:!1,depthWrite:!1});this._meshPitch=new pn(e,t),this.add(this._meshPitch)}{let e=new us;e.radius=.5;let t=new fr({color:0xff0000,transparent:!0,opacity:.5,side:2,depthTest:!1,depthWrite:!1});this._meshYaw=new pn(e,t),this.add(this._meshYaw)}{let e=new ds;e.radius=.1;let t=new ai({color:0xffffff,depthTest:!1,depthWrite:!1});this._lineTarget=new ri(e,t),this._lineTarget.frustumCulled=!1,this.add(this._lineTarget)}}dispose(){this._meshYaw.geometry.dispose(),this._meshYaw.material.dispose(),this._meshPitch.geometry.dispose(),this._meshPitch.material.dispose(),this._lineTarget.geometry.dispose(),this._lineTarget.material.dispose()}updateMatrixWorld(e){let t=H.DEG2RAD*this.vrmLookAt.yaw;this._meshYaw.geometry.theta=t,this._meshYaw.geometry.update();let n=H.DEG2RAD*this.vrmLookAt.pitch;this._meshPitch.geometry.theta=n,this._meshPitch.geometry.update(),this.vrmLookAt.getLookAtWorldPosition(ms),this.vrmLookAt.getLookAtWorldQuaternion(fs),fs.multiply(this.vrmLookAt.getFaceFrontQuaternion(ps)),this._meshYaw.position.copy(ms),this._meshYaw.quaternion.copy(fs),this._meshPitch.position.copy(ms),this._meshPitch.quaternion.copy(fs),this._meshPitch.quaternion.multiply(ps.setFromAxisAngle(ec,t)),this._meshPitch.quaternion.multiply(_s);let{target:r,autoUpdate:i}=this.vrmLookAt;r!=null&&i&&(r.getWorldPosition(hs).sub(ms),this._lineTarget.geometry.tail.copy(hs),this._lineTarget.geometry.update(),this._lineTarget.position.copy(ms)),super.updateMatrixWorld(e)}},nc=new U,rc=new U;function ic(e,t){return e.matrixWorld.decompose(nc,t,rc),t}function ac(e){return[Math.atan2(-e.z,e.x),Math.atan2(e.y,Math.sqrt(e.x*e.x+e.z*e.z))]}function oc(e){let t=Math.round(e/2/Math.PI);return e-2*Math.PI*t}var sc=new U(0,0,1),cc=new U,lc=new U,uc=new U,dc=new I,fc=new I,pc=new I,mc=new I,hc=new mn,gc=class e{constructor(e,t){this.offsetFromHeadBone=new U,this.autoUpdate=!0,this.faceFront=new U(0,0,1),this.humanoid=e,this.applier=t,this._yaw=0,this._pitch=0,this._needsUpdate=!0,this._restHeadWorldQuaternion=this.getLookAtWorldQuaternion(new I)}get yaw(){return this._yaw}set yaw(e){this._yaw=e,this._needsUpdate=!0}get pitch(){return this._pitch}set pitch(e){this._pitch=e,this._needsUpdate=!0}get euler(){return console.warn(`VRMLookAt: euler is deprecated. use getEuler() instead.`),this.getEuler(new mn)}getEuler(e){return e.set(H.DEG2RAD*this._pitch,H.DEG2RAD*this._yaw,0,`YXZ`)}copy(e){if(this.humanoid!==e.humanoid)throw Error(`VRMLookAt: humanoid must be same in order to copy`);return this.offsetFromHeadBone.copy(e.offsetFromHeadBone),this.applier=e.applier,this.autoUpdate=e.autoUpdate,this.target=e.target,this.faceFront.copy(e.faceFront),this}clone(){return new e(this.humanoid,this.applier).copy(this)}reset(){this._yaw=0,this._pitch=0,this._needsUpdate=!0}getLookAtWorldPosition(e){let t=this.humanoid.getRawBoneNode(`head`);return e.copy(this.offsetFromHeadBone).applyMatrix4(t.matrixWorld)}getLookAtWorldQuaternion(e){return ic(this.humanoid.getRawBoneNode(`head`),e)}getFaceFrontQuaternion(e){if(this.faceFront.distanceToSquared(sc)<.01)return e.copy(this._restHeadWorldQuaternion).invert();let[t,n]=ac(this.faceFront);return hc.set(0,.5*Math.PI+t,n,`YZX`),e.setFromEuler(hc).premultiply(mc.copy(this._restHeadWorldQuaternion).invert())}getLookAtWorldDirection(e){return this.getLookAtWorldQuaternion(fc),this.getFaceFrontQuaternion(pc),e.copy(sc).applyQuaternion(fc).applyQuaternion(pc).applyEuler(this.getEuler(hc))}lookAt(e){let t=dc.copy(this._restHeadWorldQuaternion).multiply(ho(this.getLookAtWorldQuaternion(fc))),n=this.getLookAtWorldPosition(lc),r=uc.copy(e).sub(n).applyQuaternion(t).normalize(),[i,a]=ac(this.faceFront),[o,s]=ac(r),c=oc(o-i),l=oc(a-s);this._yaw=H.RAD2DEG*c,this._pitch=H.RAD2DEG*l,this._needsUpdate=!0}update(e){this.target!=null&&this.autoUpdate&&this.lookAt(this.target.getWorldPosition(cc)),this._needsUpdate&&(this._needsUpdate=!1,this.applier.applyYawPitch(this._yaw,this._pitch))}};gc.EULER_ORDER=`YXZ`;var _c=gc,el=new U(0,0,1),tl=new I,nl=new I,rl=new mn(0,0,0,`YXZ`),il=class{constructor(e,t,n,r,i){this.humanoid=e,this.rangeMapHorizontalInner=t,this.rangeMapHorizontalOuter=n,this.rangeMapVerticalDown=r,this.rangeMapVerticalUp=i,this.faceFront=new U(0,0,1),this._restQuatLeftEye=new I,this._restQuatRightEye=new I,this._restLeftEyeParentWorldQuat=new I,this._restRightEyeParentWorldQuat=new I;let a=this.humanoid.getRawBoneNode(`leftEye`),o=this.humanoid.getRawBoneNode(`rightEye`);a&&(this._restQuatLeftEye.copy(a.quaternion),ic(a.parent,this._restLeftEyeParentWorldQuat)),o&&(this._restQuatRightEye.copy(o.quaternion),ic(o.parent,this._restRightEyeParentWorldQuat))}applyYawPitch(e,t){let n=this.humanoid.getRawBoneNode(`leftEye`),r=this.humanoid.getRawBoneNode(`rightEye`),i=this.humanoid.getNormalizedBoneNode(`leftEye`),a=this.humanoid.getNormalizedBoneNode(`rightEye`);n&&(rl.x=t<0?-H.DEG2RAD*this.rangeMapVerticalDown.map(-t):H.DEG2RAD*this.rangeMapVerticalUp.map(t),rl.y=e<0?-H.DEG2RAD*this.rangeMapHorizontalInner.map(-e):H.DEG2RAD*this.rangeMapHorizontalOuter.map(e),tl.setFromEuler(rl),this._getWorldFaceFrontQuat(nl),i.quaternion.copy(nl).multiply(tl).multiply(nl.invert()),tl.copy(this._restLeftEyeParentWorldQuat),n.quaternion.copy(i.quaternion).multiply(tl).premultiply(tl.invert()).multiply(this._restQuatLeftEye)),r&&(rl.x=t<0?-H.DEG2RAD*this.rangeMapVerticalDown.map(-t):H.DEG2RAD*this.rangeMapVerticalUp.map(t),rl.y=e<0?-H.DEG2RAD*this.rangeMapHorizontalOuter.map(-e):H.DEG2RAD*this.rangeMapHorizontalInner.map(e),tl.setFromEuler(rl),this._getWorldFaceFrontQuat(nl),a.quaternion.copy(nl).multiply(tl).multiply(nl.invert()),tl.copy(this._restRightEyeParentWorldQuat),r.quaternion.copy(a.quaternion).multiply(tl).premultiply(tl.invert()).multiply(this._restQuatRightEye))}lookAt(e){console.warn(`VRMLookAtBoneApplier: lookAt() is deprecated. use apply() instead.`);let t=H.RAD2DEG*e.y,n=H.RAD2DEG*e.x;this.applyYawPitch(t,n)}_getWorldFaceFrontQuat(e){if(this.faceFront.distanceToSquared(el)<.01)return e.identity();let[t,n]=ac(this.faceFront);return rl.set(0,.5*Math.PI+t,n,`YZX`),e.setFromEuler(rl)}};il.type=`bone`;var al=class{constructor(e,t,n,r,i){this.expressions=e,this.rangeMapHorizontalInner=t,this.rangeMapHorizontalOuter=n,this.rangeMapVerticalDown=r,this.rangeMapVerticalUp=i}applyYawPitch(e,t){t<0?(this.expressions.setValue(`lookDown`,0),this.expressions.setValue(`lookUp`,this.rangeMapVerticalUp.map(-t))):(this.expressions.setValue(`lookUp`,0),this.expressions.setValue(`lookDown`,this.rangeMapVerticalDown.map(t))),e<0?(this.expressions.setValue(`lookLeft`,0),this.expressions.setValue(`lookRight`,this.rangeMapHorizontalOuter.map(-e))):(this.expressions.setValue(`lookRight`,0),this.expressions.setValue(`lookLeft`,this.rangeMapHorizontalOuter.map(e)))}lookAt(e){console.warn(`VRMLookAtBoneApplier: lookAt() is deprecated. use apply() instead.`);let t=H.RAD2DEG*e.y,n=H.RAD2DEG*e.x;this.applyYawPitch(t,n)}};al.type=`expression`;var ol=class{constructor(e,t){this.inputMaxValue=e,this.outputScale=t}map(e){return this.outputScale*ca(e/this.inputMaxValue)}},sl=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),cl=.01,ll=class{get name(){return`VRMLookAtLoaderPlugin`}constructor(e,t){this.parser=e,this.helperRoot=t?.helperRoot}afterRoot(e){return K(this,null,function*(){let t=e.userData.vrmHumanoid;if(t===null)return;if(t===void 0)throw Error(`VRMLookAtLoaderPlugin: vrmHumanoid is undefined. VRMHumanoidLoaderPlugin have to be used first`);let n=e.userData.vrmExpressionManager;if(n!==null){if(n===void 0)throw Error(`VRMLookAtLoaderPlugin: vrmExpressionManager is undefined. VRMExpressionLoaderPlugin have to be used first`);e.userData.vrmLookAt=yield this._import(e,t,n)}})}_import(e,t,n){return K(this,null,function*(){return t==null||n==null?null:(yield this._v1Import(e,t,n))||(yield this._v0Import(e,t,n))||null})}_v1Import(e,t,n){return K(this,null,function*(){let e=this.parser.json;if(e.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let r=e.extensions?.VRMC_vrm;if(!r)return null;let i=r.specVersion;if(!sl.has(i))return console.warn(`VRMLookAtLoaderPlugin: Unknown VRMC_vrm specVersion "${i}"`),null;let a=r.lookAt;if(!a)return null;let o=a.type===`expression`?1:10,s=this._v1ImportRangeMap(a.rangeMapHorizontalInner,o),c=this._v1ImportRangeMap(a.rangeMapHorizontalOuter,o),l=this._v1ImportRangeMap(a.rangeMapVerticalDown,o),u=this._v1ImportRangeMap(a.rangeMapVerticalUp,o),d;d=a.type===`expression`?new al(n,s,c,l,u):new il(t,s,c,l,u);let f=this._importLookAt(t,d);return f.offsetFromHeadBone.fromArray(a.offsetFromHeadBone??[0,.06,0]),f})}_v1ImportRangeMap(e,t){let n=e?.inputMaxValue??90,r=e?.outputScale??t;return n<cl&&(console.warn(`VRMLookAtLoaderPlugin: inputMaxValue of a range map is too small. Consider reviewing the range map!`),n=cl),new ol(n,r)}_v0Import(e,t,n){return K(this,null,function*(){let e=this.parser.json.extensions?.VRM;if(!e)return null;let r=e.firstPerson;if(!r)return null;let i=r.lookAtTypeName===`BlendShape`?1:10,a=this._v0ImportDegreeMap(r.lookAtHorizontalInner,i),o=this._v0ImportDegreeMap(r.lookAtHorizontalOuter,i),s=this._v0ImportDegreeMap(r.lookAtVerticalDown,i),c=this._v0ImportDegreeMap(r.lookAtVerticalUp,i),l;l=r.lookAtTypeName===`BlendShape`?new al(n,a,o,s,c):new il(t,a,o,s,c);let u=this._importLookAt(t,l);return r.firstPersonBoneOffset?u.offsetFromHeadBone.set(r.firstPersonBoneOffset.x??0,r.firstPersonBoneOffset.y??.06,-(r.firstPersonBoneOffset.z??0)):u.offsetFromHeadBone.set(0,.06,0),u.faceFront.set(0,0,-1),l instanceof il&&l.faceFront.set(0,0,-1),u})}_v0ImportDegreeMap(e,t){let n=e?.curve;JSON.stringify(n)!==`[0,0,0,1,1,1,1,0]`&&console.warn(`Curves of LookAtDegreeMap defined in VRM 0.0 are not supported`);let r=e?.xRange??90,i=e?.yRange??t;return r<cl&&(console.warn(`VRMLookAtLoaderPlugin: xRange of a degree map is too small. Consider reviewing the degree map!`),r=cl),new ol(r,i)}_importLookAt(e,t){let n=new _c(e,t);if(this.helperRoot){let e=new tc(n);this.helperRoot.add(e),e.renderOrder=this.helperRoot.renderOrder}return n}};function ul(e,t){return typeof e!=`string`||e===``?``:(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^/]+).*/i,`$1`)),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}var dl=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),fl=class{get name(){return`VRMMetaLoaderPlugin`}constructor(e,t){this.parser=e,this.needThumbnailImage=t?.needThumbnailImage??!1,this.acceptLicenseUrls=t?.acceptLicenseUrls??[`https://vrm.dev/licenses/1.0/`],this.acceptV0Meta=t?.acceptV0Meta??!0}afterRoot(e){return K(this,null,function*(){e.userData.vrmMeta=yield this._import(e)})}_import(e){return K(this,null,function*(){return(yield this._v1Import(e))??(yield this._v0Import(e))??null})}_v1Import(e){return K(this,null,function*(){let e=this.parser.json;if(e.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let t=e.extensions?.VRMC_vrm;if(t==null)return null;let n=t.specVersion;if(!dl.has(n))return console.warn(`VRMMetaLoaderPlugin: Unknown VRMC_vrm specVersion "${n}"`),null;let r=t.meta;if(!r)return null;let i=r.licenseUrl,a;if(!new Set(this.acceptLicenseUrls).has(i))throw Error(`VRMMetaLoaderPlugin: The license url "${i}" is not accepted`);return this.needThumbnailImage&&r.thumbnailImage!=null&&(a=(yield this._extractGLTFImage(r.thumbnailImage))??void 0),{metaVersion:`1`,name:r.name,version:r.version,authors:r.authors,copyrightInformation:r.copyrightInformation,contactInformation:r.contactInformation,references:r.references,thirdPartyLicenses:r.thirdPartyLicenses,thumbnailImage:a,licenseUrl:r.licenseUrl,avatarPermission:r.avatarPermission,allowExcessivelyViolentUsage:r.allowExcessivelyViolentUsage,allowExcessivelySexualUsage:r.allowExcessivelySexualUsage,commercialUsage:r.commercialUsage,allowPoliticalOrReligiousUsage:r.allowPoliticalOrReligiousUsage,allowAntisocialOrHateUsage:r.allowAntisocialOrHateUsage,creditNotation:r.creditNotation,allowRedistribution:r.allowRedistribution,modification:r.modification,otherLicenseUrl:r.otherLicenseUrl}})}_v0Import(e){return K(this,null,function*(){let e=this.parser.json.extensions?.VRM;if(!e)return null;let t=e.meta,n;if(!t)return null;if(!this.acceptV0Meta)throw Error(`VRMMetaLoaderPlugin: Attempted to load VRM0.0 meta but acceptV0Meta is false`);return this.needThumbnailImage&&t.texture!=null&&t.texture!==-1&&(n=yield this.parser.getDependency(`texture`,t.texture)),{metaVersion:`0`,allowedUserName:t.allowedUserName,author:t.author,commercialUssageName:t.commercialUssageName,contactInformation:t.contactInformation,licenseName:t.licenseName,otherLicenseUrl:t.otherLicenseUrl,otherPermissionUrl:t.otherPermissionUrl,reference:t.reference,sexualUssageName:t.sexualUssageName,texture:n??void 0,title:t.title,version:t.version,violentUssageName:t.violentUssageName}})}_extractGLTFImage(e){return K(this,null,function*(){let t=this.parser.json.images?.[e];if(t==null)return console.warn(`VRMMetaLoaderPlugin: Attempt to use images[${e}] of glTF as a thumbnail but the image doesn't exist`),null;let n=t.uri;if(t.bufferView!=null){let e=yield this.parser.getDependency(`bufferView`,t.bufferView),r=new Blob([e],{type:t.mimeType});n=URL.createObjectURL(r)}return n==null?(console.warn(`VRMMetaLoaderPlugin: Attempt to use images[${e}] of glTF as a thumbnail but the image couldn't load properly`),null):yield new cn().loadAsync(ul(n,this.parser.options.path)).catch(e=>(console.error(e),console.warn(`VRMMetaLoaderPlugin: Failed to load a thumbnail image`),null))})}},pl=class{constructor(e){this.scene=e.scene,this.meta=e.meta,this.humanoid=e.humanoid,this.expressionManager=e.expressionManager,this.firstPerson=e.firstPerson,this.lookAt=e.lookAt}update(e){this.humanoid.update(),this.lookAt&&this.lookAt.update(e),this.expressionManager&&this.expressionManager.update()}},ml=class extends pl{constructor(e){super(e),this.materials=e.materials,this.springBoneManager=e.springBoneManager,this.nodeConstraintManager=e.nodeConstraintManager}update(e){super.update(e),this.nodeConstraintManager&&this.nodeConstraintManager.update(),this.springBoneManager&&this.springBoneManager.update(e),this.materials&&this.materials.forEach(t=>{t.update&&t.update(e)})}},hl=Object.defineProperty,gl=Object.getOwnPropertySymbols,_l=Object.prototype.hasOwnProperty,eu=Object.prototype.propertyIsEnumerable,tu=(e,t,n)=>t in e?hl(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n,nu=(e,t)=>{for(var n in t||={})_l.call(t,n)&&tu(e,n,t[n]);if(gl)for(var n of gl(t))eu.call(t,n)&&tu(e,n,t[n]);return e},ru=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())});function iu(e,t){e.colorSpace=t}var au=class{get pending(){return Promise.all(this._pendings)}constructor(e,t){this._parser=e,this._materialParams=t,this._pendings=[]}assignPrimitive(e,t){t!=null&&(this._materialParams[e]=t)}assignColor(e,t,n){if(t!=null){let r=new B().fromArray(t);n&&r.convertSRGBToLinear(),this._materialParams[e]=r}}assignTexture(e,t,n){return ru(this,null,function*(){let r=ru(this,null,function*(){if(t!=null){let r=yield this._parser.assignTexture(this._materialParams,e,t);if(r==null){console.warn(`GLTFMToonMaterialParamsAssignHelper: Failed to load texture. The rendering result may be wrong`);return}n&&iu(r,`srgb`)}});return this._pendings.push(r),r})}assignTextureByIndex(e,t,n){return ru(this,null,function*(){return this.assignTexture(e,t==null?void 0:{index:t},n)})}},ou=`// #define PHONG

varying vec3 vViewPosition;

#ifndef FLAT_SHADED
  varying vec3 vNormal;
#endif

#include <common>

// #include <uv_pars_vertex>
#ifdef MTOON_USE_UV
  varying vec2 vUv;

  // COMPAT: pre-r151 uses a common uvTransform
  #if THREE_VRM_THREE_REVISION < 151
    uniform mat3 uvTransform;
  #endif
#endif

// #include <uv2_pars_vertex>
// COMAPT: pre-r151 uses uv2 for lightMap and aoMap
#if THREE_VRM_THREE_REVISION < 151
  #if defined( USE_LIGHTMAP ) || defined( USE_AOMAP )
    attribute vec2 uv2;
    varying vec2 vUv2;
    uniform mat3 uv2Transform;
  #endif
#endif

// #include <displacementmap_pars_vertex>
// #include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>

#ifdef USE_OUTLINEWIDTHMULTIPLYTEXTURE
  uniform sampler2D outlineWidthMultiplyTexture;
  uniform mat3 outlineWidthMultiplyTextureUvTransform;
#endif

uniform float outlineWidthFactor;

void main() {

  // #include <uv_vertex>
  #ifdef MTOON_USE_UV
    // COMPAT: pre-r151 uses a common uvTransform
    #if THREE_VRM_THREE_REVISION >= 151
      vUv = uv;
    #else
      vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
    #endif
  #endif

  // #include <uv2_vertex>
  // COMAPT: pre-r151 uses uv2 for lightMap and aoMap
  #if THREE_VRM_THREE_REVISION < 151
    #if defined( USE_LIGHTMAP ) || defined( USE_AOMAP )
      vUv2 = ( uv2Transform * vec3( uv2, 1 ) ).xy;
    #endif
  #endif

  #include <color_vertex>

  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>

  // we need this to compute the outline properly
  objectNormal = normalize( objectNormal );

  #include <defaultnormal_vertex>

  #ifndef FLAT_SHADED // Normal computed with derivatives when FLAT_SHADED
    vNormal = normalize( transformedNormal );
  #endif

  #include <begin_vertex>

  #include <morphtarget_vertex>
  #include <skinning_vertex>
  // #include <displacementmap_vertex>
  #include <project_vertex>
  #include <logdepthbuf_vertex>
  #include <clipping_planes_vertex>

  vViewPosition = - mvPosition.xyz;

  #ifdef OUTLINE
    float worldNormalLength = length( transformedNormal );
    vec3 outlineOffset = outlineWidthFactor * worldNormalLength * objectNormal;

    #ifdef USE_OUTLINEWIDTHMULTIPLYTEXTURE
      vec2 outlineWidthMultiplyTextureUv = ( outlineWidthMultiplyTextureUvTransform * vec3( vUv, 1 ) ).xy;
      float outlineTex = texture2D( outlineWidthMultiplyTexture, outlineWidthMultiplyTextureUv ).g;
      outlineOffset *= outlineTex;
    #endif

    #ifdef OUTLINE_WIDTH_SCREEN
      outlineOffset *= vViewPosition.z / projectionMatrix[ 1 ].y;
    #endif

    gl_Position = projectionMatrix * modelViewMatrix * vec4( outlineOffset + transformed, 1.0 );

    gl_Position.z += 1E-6 * gl_Position.w; // anti-artifact magic
  #endif

  #include <worldpos_vertex>
  // #include <envmap_vertex>
  #include <shadowmap_vertex>
  #include <fog_vertex>

}`,su=`// #define PHONG

uniform vec3 litFactor;

uniform float opacity;

uniform vec3 shadeColorFactor;
#ifdef USE_SHADEMULTIPLYTEXTURE
  uniform sampler2D shadeMultiplyTexture;
  uniform mat3 shadeMultiplyTextureUvTransform;
#endif

uniform float shadingShiftFactor;
uniform float shadingToonyFactor;

#ifdef USE_SHADINGSHIFTTEXTURE
  uniform sampler2D shadingShiftTexture;
  uniform mat3 shadingShiftTextureUvTransform;
  uniform float shadingShiftTextureScale;
#endif

uniform float giEqualizationFactor;

uniform vec3 parametricRimColorFactor;
#ifdef USE_RIMMULTIPLYTEXTURE
  uniform sampler2D rimMultiplyTexture;
  uniform mat3 rimMultiplyTextureUvTransform;
#endif
uniform float rimLightingMixFactor;
uniform float parametricRimFresnelPowerFactor;
uniform float parametricRimLiftFactor;

#ifdef USE_MATCAPTEXTURE
  uniform vec3 matcapFactor;
  uniform sampler2D matcapTexture;
  uniform mat3 matcapTextureUvTransform;
#endif

uniform vec3 emissive;
uniform float emissiveIntensity;

uniform vec3 outlineColorFactor;
uniform float outlineLightingMixFactor;

#ifdef USE_UVANIMATIONMASKTEXTURE
  uniform sampler2D uvAnimationMaskTexture;
  uniform mat3 uvAnimationMaskTextureUvTransform;
#endif

uniform float uvAnimationScrollXOffset;
uniform float uvAnimationScrollYOffset;
uniform float uvAnimationRotationPhase;

#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>

// #include <uv_pars_fragment>
#if ( defined( MTOON_USE_UV ) && !defined( MTOON_UVS_VERTEX_ONLY ) )
  varying vec2 vUv;
#endif

// #include <uv2_pars_fragment>
// COMAPT: pre-r151 uses uv2 for lightMap and aoMap
#if THREE_VRM_THREE_REVISION < 151
  #if defined( USE_LIGHTMAP ) || defined( USE_AOMAP )
    varying vec2 vUv2;
  #endif
#endif

#include <map_pars_fragment>

#ifdef USE_MAP
  uniform mat3 mapUvTransform;
#endif

// #include <alphamap_pars_fragment>

#include <alphatest_pars_fragment>

#include <aomap_pars_fragment>
// #include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>

#ifdef USE_EMISSIVEMAP
  uniform mat3 emissiveMapUvTransform;
#endif

// #include <envmap_common_pars_fragment>
// #include <envmap_pars_fragment>
// #include <cube_uv_reflection_fragment>
#include <fog_pars_fragment>

// #include <bsdfs>
// COMPAT: pre-r151 doesn't have BRDF_Lambert in <common>
#if THREE_VRM_THREE_REVISION < 151
  vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
    return RECIPROCAL_PI * diffuseColor;
  }
#endif

#include <lights_pars_begin>

#include <normal_pars_fragment>

// #include <lights_phong_pars_fragment>
varying vec3 vViewPosition;

struct MToonMaterial {
  vec3 diffuseColor;
  vec3 shadeColor;
  float shadingShift;
};

float linearstep( float a, float b, float t ) {
  return clamp( ( t - a ) / ( b - a ), 0.0, 1.0 );
}

/**
 * Convert NdotL into toon shading factor using shadingShift and shadingToony
 */
float getShading(
  const in float dotNL,
  const in float shadow,
  const in float shadingShift
) {
  float shading = dotNL;
  shading = shading + shadingShift;
  shading = linearstep( -1.0 + shadingToonyFactor, 1.0 - shadingToonyFactor, shading );
  shading *= shadow;
  return shading;
}

/**
 * Mix diffuseColor and shadeColor using shading factor and light color
 */
vec3 getDiffuse(
  const in MToonMaterial material,
  const in float shading,
  in vec3 lightColor
) {
  #ifdef DEBUG_LITSHADERATE
    return vec3( BRDF_Lambert( shading * lightColor ) );
  #endif

  vec3 col = lightColor * BRDF_Lambert( mix( material.shadeColor, material.diffuseColor, shading ) );

  // The "comment out if you want to PBR absolutely" line
  #ifdef V0_COMPAT_SHADE
    col = min( col, material.diffuseColor );
  #endif

  return col;
}

// COMPAT: pre-r156 uses a struct GeometricContext
#if THREE_VRM_THREE_REVISION >= 157
  void RE_Direct_MToon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in MToonMaterial material, const in float shadow, inout ReflectedLight reflectedLight ) {
    float dotNL = clamp( dot( geometryNormal, directLight.direction ), -1.0, 1.0 );
    vec3 irradiance = directLight.color;

    // directSpecular will be used for rim lighting, not an actual specular
    reflectedLight.directSpecular += irradiance;

    irradiance *= dotNL;

    float shading = getShading( dotNL, shadow, material.shadingShift );

    // toon shaded diffuse
    reflectedLight.directDiffuse += getDiffuse( material, shading, directLight.color );
  }

  void RE_IndirectDiffuse_MToon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in MToonMaterial material, inout ReflectedLight reflectedLight ) {
    // indirect diffuse will use diffuseColor, no shadeColor involved
    reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );

    // directSpecular will be used for rim lighting, not an actual specular
    reflectedLight.directSpecular += irradiance;
  }
#else
  void RE_Direct_MToon( const in IncidentLight directLight, const in GeometricContext geometry, const in MToonMaterial material, const in float shadow, inout ReflectedLight reflectedLight ) {
    float dotNL = clamp( dot( geometry.normal, directLight.direction ), -1.0, 1.0 );
    vec3 irradiance = directLight.color;

    // directSpecular will be used for rim lighting, not an actual specular
    reflectedLight.directSpecular += irradiance;

    irradiance *= dotNL;

    float shading = getShading( dotNL, shadow, material.shadingShift );

    // toon shaded diffuse
    reflectedLight.directDiffuse += getDiffuse( material, shading, directLight.color );
  }

  void RE_IndirectDiffuse_MToon( const in vec3 irradiance, const in GeometricContext geometry, const in MToonMaterial material, inout ReflectedLight reflectedLight ) {
    // indirect diffuse will use diffuseColor, no shadeColor involved
    reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );

    // directSpecular will be used for rim lighting, not an actual specular
    reflectedLight.directSpecular += irradiance;
  }
#endif

#define RE_Direct RE_Direct_MToon
#define RE_IndirectDiffuse RE_IndirectDiffuse_MToon
#define Material_LightProbeLOD( material ) (0)

#include <shadowmap_pars_fragment>
// #include <bumpmap_pars_fragment>

// #include <normalmap_pars_fragment>
#ifdef USE_NORMALMAP

  uniform sampler2D normalMap;
  uniform mat3 normalMapUvTransform;
  uniform vec2 normalScale;

#endif

// COMPAT: pre-r151
// USE_NORMALMAP_OBJECTSPACE used to be OBJECTSPACE_NORMALMAP in pre-r151
#if defined( USE_NORMALMAP_OBJECTSPACE ) || defined( OBJECTSPACE_NORMALMAP )

  uniform mat3 normalMatrix;

#endif

// COMPAT: pre-r151
// USE_NORMALMAP_TANGENTSPACE used to be TANGENTSPACE_NORMALMAP in pre-r151
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( TANGENTSPACE_NORMALMAP ) )

  // Per-Pixel Tangent Space Normal Mapping
  // http://hacksoflife.blogspot.ch/2009/11/per-pixel-tangent-space-normal-mapping.html

  // three-vrm specific change: it requires \`uv\` as an input in order to support uv scrolls

  // Temporary compat against shader change @ Three.js r126, r151
  #if THREE_VRM_THREE_REVISION >= 151

    mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {

      vec3 q0 = dFdx( eye_pos.xyz );
      vec3 q1 = dFdy( eye_pos.xyz );
      vec2 st0 = dFdx( uv.st );
      vec2 st1 = dFdy( uv.st );

      vec3 N = surf_norm;

      vec3 q1perp = cross( q1, N );
      vec3 q0perp = cross( N, q0 );

      vec3 T = q1perp * st0.x + q0perp * st1.x;
      vec3 B = q1perp * st0.y + q0perp * st1.y;

      float det = max( dot( T, T ), dot( B, B ) );
      float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );

      return mat3( T * scale, B * scale, N );

    }

  #else

    vec3 perturbNormal2Arb( vec2 uv, vec3 eye_pos, vec3 surf_norm, vec3 mapN, float faceDirection ) {

      vec3 q0 = vec3( dFdx( eye_pos.x ), dFdx( eye_pos.y ), dFdx( eye_pos.z ) );
      vec3 q1 = vec3( dFdy( eye_pos.x ), dFdy( eye_pos.y ), dFdy( eye_pos.z ) );
      vec2 st0 = dFdx( uv.st );
      vec2 st1 = dFdy( uv.st );

      vec3 N = normalize( surf_norm );

      vec3 q1perp = cross( q1, N );
      vec3 q0perp = cross( N, q0 );

      vec3 T = q1perp * st0.x + q0perp * st1.x;
      vec3 B = q1perp * st0.y + q0perp * st1.y;

      // three-vrm specific change: Workaround for the issue that happens when delta of uv = 0.0
      // TODO: Is this still required? Or shall I make a PR about it?
      if ( length( T ) == 0.0 || length( B ) == 0.0 ) {
        return surf_norm;
      }

      float det = max( dot( T, T ), dot( B, B ) );
      float scale = ( det == 0.0 ) ? 0.0 : faceDirection * inversesqrt( det );

      return normalize( T * ( mapN.x * scale ) + B * ( mapN.y * scale ) + N * mapN.z );

    }

  #endif

#endif

// #include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>

// == post correction ==========================================================
void postCorrection() {
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <premultiplied_alpha_fragment>
  #include <dithering_fragment>
}

// == main procedure ===========================================================
void main() {
  #include <clipping_planes_fragment>

  vec2 uv = vec2(0.5, 0.5);

  #if ( defined( MTOON_USE_UV ) && !defined( MTOON_UVS_VERTEX_ONLY ) )
    uv = vUv;

    float uvAnimMask = 1.0;
    #ifdef USE_UVANIMATIONMASKTEXTURE
      vec2 uvAnimationMaskTextureUv = ( uvAnimationMaskTextureUvTransform * vec3( uv, 1 ) ).xy;
      uvAnimMask = texture2D( uvAnimationMaskTexture, uvAnimationMaskTextureUv ).b;
    #endif

    float uvRotCos = cos( uvAnimationRotationPhase * uvAnimMask );
    float uvRotSin = sin( uvAnimationRotationPhase * uvAnimMask );
    uv = mat2( uvRotCos, -uvRotSin, uvRotSin, uvRotCos ) * ( uv - 0.5 ) + 0.5;
    uv = uv + vec2( uvAnimationScrollXOffset, uvAnimationScrollYOffset ) * uvAnimMask;
  #endif

  #ifdef DEBUG_UV
    gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
    #if ( defined( MTOON_USE_UV ) && !defined( MTOON_UVS_VERTEX_ONLY ) )
      gl_FragColor = vec4( uv, 0.0, 1.0 );
    #endif
    return;
  #endif

  vec4 diffuseColor = vec4( litFactor, opacity );
  ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
  vec3 totalEmissiveRadiance = emissive * emissiveIntensity;

  #include <logdepthbuf_fragment>

  // #include <map_fragment>
  #ifdef USE_MAP
    vec2 mapUv = ( mapUvTransform * vec3( uv, 1 ) ).xy;
    vec4 sampledDiffuseColor = texture2D( map, mapUv );
    #ifdef DECODE_VIDEO_TEXTURE
      sampledDiffuseColor = vec4( mix( pow( sampledDiffuseColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), sampledDiffuseColor.rgb * 0.0773993808, vec3( lessThanEqual( sampledDiffuseColor.rgb, vec3( 0.04045 ) ) ) ), sampledDiffuseColor.w );
    #endif
    diffuseColor *= sampledDiffuseColor;
  #endif

  // #include <color_fragment>
  #if ( defined( USE_COLOR ) && !defined( IGNORE_VERTEX_COLOR ) )
    diffuseColor.rgb *= vColor;
  #endif

  // #include <alphamap_fragment>

  #include <alphatest_fragment>

  // #include <specularmap_fragment>

  // #include <normal_fragment_begin>
  float faceDirection = gl_FrontFacing ? 1.0 : -1.0;

  #ifdef FLAT_SHADED

    vec3 fdx = dFdx( vViewPosition );
    vec3 fdy = dFdy( vViewPosition );
    vec3 normal = normalize( cross( fdx, fdy ) );

  #else

    vec3 normal = normalize( vNormal );

    #ifdef DOUBLE_SIDED

      normal *= faceDirection;

    #endif

  #endif

  #ifdef USE_NORMALMAP

    vec2 normalMapUv = ( normalMapUvTransform * vec3( uv, 1 ) ).xy;

  #endif

  #ifdef USE_NORMALMAP_TANGENTSPACE

    #ifdef USE_TANGENT

      mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );

    #else

      mat3 tbn = getTangentFrame( - vViewPosition, normal, normalMapUv );

    #endif

    #if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )

      tbn[0] *= faceDirection;
      tbn[1] *= faceDirection;

    #endif

  #endif

  #ifdef USE_CLEARCOAT_NORMALMAP

    #ifdef USE_TANGENT

      mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );

    #else

      mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );

    #endif

    #if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )

      tbn2[0] *= faceDirection;
      tbn2[1] *= faceDirection;

    #endif

  #endif

  // non perturbed normal for clearcoat among others

  vec3 nonPerturbedNormal = normal;

  #ifdef OUTLINE
    normal *= -1.0;
  #endif

  // #include <normal_fragment_maps>

  // COMPAT: pre-r151
  // USE_NORMALMAP_OBJECTSPACE used to be OBJECTSPACE_NORMALMAP in pre-r151
  #if defined( USE_NORMALMAP_OBJECTSPACE ) || defined( OBJECTSPACE_NORMALMAP )

    normal = texture2D( normalMap, normalMapUv ).xyz * 2.0 - 1.0; // overrides both flatShading and attribute normals

    #ifdef FLIP_SIDED

      normal = - normal;

    #endif

    #ifdef DOUBLE_SIDED

      normal = normal * faceDirection;

    #endif

    normal = normalize( normalMatrix * normal );

  // COMPAT: pre-r151
  // USE_NORMALMAP_TANGENTSPACE used to be TANGENTSPACE_NORMALMAP in pre-r151
  #elif defined( USE_NORMALMAP_TANGENTSPACE ) || defined( TANGENTSPACE_NORMALMAP )

    vec3 mapN = texture2D( normalMap, normalMapUv ).xyz * 2.0 - 1.0;
    mapN.xy *= normalScale;

    // COMPAT: pre-r151
    #if THREE_VRM_THREE_REVISION >= 151 || defined( USE_TANGENT )

      normal = normalize( tbn * mapN );

    #else

      normal = perturbNormal2Arb( uv, -vViewPosition, normal, mapN, faceDirection );

    #endif

  #endif

  // #include <emissivemap_fragment>
  #ifdef USE_EMISSIVEMAP
    vec2 emissiveMapUv = ( emissiveMapUvTransform * vec3( uv, 1 ) ).xy;
    totalEmissiveRadiance *= texture2D( emissiveMap, emissiveMapUv ).rgb;
  #endif

  #ifdef DEBUG_NORMAL
    gl_FragColor = vec4( 0.5 + 0.5 * normal, 1.0 );
    return;
  #endif

  // -- MToon: lighting --------------------------------------------------------
  // accumulation
  // #include <lights_phong_fragment>
  MToonMaterial material;

  material.diffuseColor = diffuseColor.rgb;

  material.shadeColor = shadeColorFactor;
  #ifdef USE_SHADEMULTIPLYTEXTURE
    vec2 shadeMultiplyTextureUv = ( shadeMultiplyTextureUvTransform * vec3( uv, 1 ) ).xy;
    material.shadeColor *= texture2D( shadeMultiplyTexture, shadeMultiplyTextureUv ).rgb;
  #endif

  #if ( defined( USE_COLOR ) && !defined( IGNORE_VERTEX_COLOR ) )
    material.shadeColor.rgb *= vColor;
  #endif

  material.shadingShift = shadingShiftFactor;
  #ifdef USE_SHADINGSHIFTTEXTURE
    vec2 shadingShiftTextureUv = ( shadingShiftTextureUvTransform * vec3( uv, 1 ) ).xy;
    material.shadingShift += texture2D( shadingShiftTexture, shadingShiftTextureUv ).r * shadingShiftTextureScale;
  #endif

  // #include <lights_fragment_begin>

  // MToon Specific changes:
  // Since we want to take shadows into account of shading instead of irradiance,
  // we had to modify the codes that multiplies the results of shadowmap into color of direct lights.

  // COMPAT: pre-r156 uses a struct GeometricContext
  #if THREE_VRM_THREE_REVISION >= 157
    vec3 geometryPosition = - vViewPosition;
    vec3 geometryNormal = normal;
    vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );

    vec3 geometryClearcoatNormal;

    #ifdef USE_CLEARCOAT

      geometryClearcoatNormal = clearcoatNormal;

    #endif
  #else
    GeometricContext geometry;

    geometry.position = - vViewPosition;
    geometry.normal = normal;
    geometry.viewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );

    #ifdef USE_CLEARCOAT

      geometry.clearcoatNormal = clearcoatNormal;

    #endif
  #endif

  IncidentLight directLight;

  // since these variables will be used in unrolled loop, we have to define in prior
  float shadow;

  #if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )

    PointLight pointLight;
    #if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
    PointLightShadow pointLightShadow;
    #endif

    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {

      pointLight = pointLights[ i ];

      // COMPAT: pre-r156 uses a struct GeometricContext
      #if THREE_VRM_THREE_REVISION >= 157
        getPointLightInfo( pointLight, geometryPosition, directLight );
      #else
        getPointLightInfo( pointLight, geometry, directLight );
      #endif

      shadow = 1.0;
      #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
      pointLightShadow = pointLightShadows[ i ];
      // COMPAT: pre-r166
      // r166 introduced shadowIntensity
      #if THREE_VRM_THREE_REVISION >= 166
        shadow = all( bvec2( directLight.visible, receiveShadow ) ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
      #else
        shadow = all( bvec2( directLight.visible, receiveShadow ) ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
      #endif
      #endif

      // COMPAT: pre-r156 uses a struct GeometricContext
      #if THREE_VRM_THREE_REVISION >= 157
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, shadow, reflectedLight );
      #else
        RE_Direct( directLight, geometry, material, shadow, reflectedLight );
      #endif

    }
    #pragma unroll_loop_end

  #endif

  #if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )

    SpotLight spotLight;
    // COMPAT: pre-r144 uses NUM_SPOT_LIGHT_SHADOWS, r144+ uses NUM_SPOT_LIGHT_COORDS
    #if THREE_VRM_THREE_REVISION >= 144
      #if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_COORDS > 0
      SpotLightShadow spotLightShadow;
      #endif
    #elif defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
    SpotLightShadow spotLightShadow;
    #endif

    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {

      spotLight = spotLights[ i ];

      // COMPAT: pre-r156 uses a struct GeometricContext
      #if THREE_VRM_THREE_REVISION >= 157
        getSpotLightInfo( spotLight, geometryPosition, directLight );
      #else
        getSpotLightInfo( spotLight, geometry, directLight );
      #endif

      shadow = 1.0;
      // COMPAT: pre-r144 uses NUM_SPOT_LIGHT_SHADOWS and vSpotShadowCoord, r144+ uses NUM_SPOT_LIGHT_COORDS and vSpotLightCoord
      // COMPAT: pre-r166 does not have shadowIntensity, r166+ has shadowIntensity
      #if THREE_VRM_THREE_REVISION >= 166
        #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_COORDS )
        spotLightShadow = spotLightShadows[ i ];
        shadow = all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
        #endif
      #elif THREE_VRM_THREE_REVISION >= 144
        #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_COORDS )
        spotLightShadow = spotLightShadows[ i ];
        shadow = all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
        #endif
      #elif defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
      spotLightShadow = spotLightShadows[ i ];
      shadow = all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotShadowCoord[ i ] ) : 1.0;
      #endif

      // COMPAT: pre-r156 uses a struct GeometricContext
      #if THREE_VRM_THREE_REVISION >= 157
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, shadow, reflectedLight );
      #else
        RE_Direct( directLight, geometry, material, shadow, reflectedLight );
      #endif

    }
    #pragma unroll_loop_end

  #endif

  #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )

    DirectionalLight directionalLight;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow directionalLightShadow;
    #endif

    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

      directionalLight = directionalLights[ i ];

      // COMPAT: pre-r156 uses a struct GeometricContext
      #if THREE_VRM_THREE_REVISION >= 157
        getDirectionalLightInfo( directionalLight, directLight );
      #else
        getDirectionalLightInfo( directionalLight, geometry, directLight );
      #endif

      shadow = 1.0;
      #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
      directionalLightShadow = directionalLightShadows[ i ];
      // COMPAT: pre-r166
      // r166 introduced shadowIntensity
      #if THREE_VRM_THREE_REVISION >= 166
        shadow = all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
      #else
        shadow = all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
      #endif
      #endif

      // COMPAT: pre-r156 uses a struct GeometricContext
      #if THREE_VRM_THREE_REVISION >= 157
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, shadow, reflectedLight );
      #else
        RE_Direct( directLight, geometry, material, shadow, reflectedLight );
      #endif

    }
    #pragma unroll_loop_end

  #endif

  // #if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )

  //   RectAreaLight rectAreaLight;

  //   #pragma unroll_loop_start
  //   for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {

  //     rectAreaLight = rectAreaLights[ i ];
  //     RE_Direct_RectArea( rectAreaLight, geometry, material, reflectedLight );

  //   }
  //   #pragma unroll_loop_end

  // #endif

  #if defined( RE_IndirectDiffuse )

    vec3 iblIrradiance = vec3( 0.0 );

    vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );

    // COMPAT: pre-r156 uses a struct GeometricContext
    // COMPAT: pre-r156 doesn't have a define USE_LIGHT_PROBES
    #if THREE_VRM_THREE_REVISION >= 157
      #if defined( USE_LIGHT_PROBES )
        irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
      #endif
    #else
      irradiance += getLightProbeIrradiance( lightProbe, geometry.normal );
    #endif

    #if ( NUM_HEMI_LIGHTS > 0 )

      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {

        // COMPAT: pre-r156 uses a struct GeometricContext
        #if THREE_VRM_THREE_REVISION >= 157
          irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
        #else
          irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometry.normal );
        #endif

      }
      #pragma unroll_loop_end

    #endif

  #endif

  // #if defined( RE_IndirectSpecular )

  //   vec3 radiance = vec3( 0.0 );
  //   vec3 clearcoatRadiance = vec3( 0.0 );

  // #endif

  #include <lights_fragment_maps>
  #include <lights_fragment_end>

  // modulation
  #include <aomap_fragment>

  vec3 col = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;

  #ifdef DEBUG_LITSHADERATE
    gl_FragColor = vec4( col, diffuseColor.a );
    postCorrection();
    return;
  #endif

  // -- MToon: rim lighting -----------------------------------------
  vec3 viewDir = normalize( vViewPosition );

  #ifndef PHYSICALLY_CORRECT_LIGHTS
    reflectedLight.directSpecular /= PI;
  #endif
  vec3 rimMix = mix( vec3( 1.0 ), reflectedLight.directSpecular, rimLightingMixFactor );

  vec3 rim = parametricRimColorFactor * pow( saturate( 1.0 - dot( viewDir, normal ) + parametricRimLiftFactor ), parametricRimFresnelPowerFactor );

  #ifdef USE_MATCAPTEXTURE
    {
      vec3 x = normalize( vec3( viewDir.z, 0.0, -viewDir.x ) );
      vec3 y = cross( viewDir, x ); // guaranteed to be normalized
      vec2 sphereUv = 0.5 + 0.5 * vec2( dot( x, normal ), -dot( y, normal ) );
      sphereUv = ( matcapTextureUvTransform * vec3( sphereUv, 1 ) ).xy;
      vec3 matcap = texture2D( matcapTexture, sphereUv ).rgb;
      rim += matcapFactor * matcap;
    }
  #endif

  #ifdef USE_RIMMULTIPLYTEXTURE
    vec2 rimMultiplyTextureUv = ( rimMultiplyTextureUvTransform * vec3( uv, 1 ) ).xy;
    rim *= texture2D( rimMultiplyTexture, rimMultiplyTextureUv ).rgb;
  #endif

  col += rimMix * rim;

  // -- MToon: Emission --------------------------------------------------------
  col += totalEmissiveRadiance;

  // #include <envmap_fragment>

  // -- Almost done! -----------------------------------------------------------
  #if defined( OUTLINE )
    col = outlineColorFactor.rgb * mix( vec3( 1.0 ), col, outlineLightingMixFactor );
  #endif

  #ifdef OPAQUE
    diffuseColor.a = 1.0;
  #endif

  gl_FragColor = vec4( col, diffuseColor.a );
  postCorrection();
}
`,cu={None:`none`,Normal:`normal`,LitShadeRate:`litShadeRate`,UV:`uv`},lu={None:`none`,WorldCoordinates:`worldCoordinates`,ScreenCoordinates:`screenCoordinates`};function uu(e){return e.colorSpace}var du=class extends an{constructor(e={}){super({vertexShader:ou,fragmentShader:su}),this.uvAnimationScrollXSpeedFactor=0,this.uvAnimationScrollYSpeedFactor=0,this.uvAnimationRotationSpeedFactor=0,this.fog=!0,this.normalMapType=0,this._ignoreVertexColor=!0,this._v0CompatShade=!1,this._debugMode=cu.None,this._outlineWidthMode=lu.None,this._isOutline=!1,e.transparentWithZWrite&&(e.depthWrite=!0),delete e.transparentWithZWrite,e.fog=!0,e.lights=!0,e.clipping=!0,this.uniforms=pr.merge([G.common,G.normalmap,G.emissivemap,G.fog,G.lights,{litFactor:{value:new B(1,1,1)},mapUvTransform:{value:new F},colorAlpha:{value:1},normalMapUvTransform:{value:new F},shadeColorFactor:{value:new B(0,0,0)},shadeMultiplyTexture:{value:null},shadeMultiplyTextureUvTransform:{value:new F},shadingShiftFactor:{value:0},shadingShiftTexture:{value:null},shadingShiftTextureUvTransform:{value:new F},shadingShiftTextureScale:{value:1},shadingToonyFactor:{value:.9},giEqualizationFactor:{value:.9},matcapFactor:{value:new B(1,1,1)},matcapTexture:{value:null},matcapTextureUvTransform:{value:new F},parametricRimColorFactor:{value:new B(0,0,0)},rimMultiplyTexture:{value:null},rimMultiplyTextureUvTransform:{value:new F},rimLightingMixFactor:{value:1},parametricRimFresnelPowerFactor:{value:5},parametricRimLiftFactor:{value:0},emissive:{value:new B(0,0,0)},emissiveIntensity:{value:1},emissiveMapUvTransform:{value:new F},outlineWidthMultiplyTexture:{value:null},outlineWidthMultiplyTextureUvTransform:{value:new F},outlineWidthFactor:{value:0},outlineColorFactor:{value:new B(0,0,0)},outlineLightingMixFactor:{value:1},uvAnimationMaskTexture:{value:null},uvAnimationMaskTextureUvTransform:{value:new F},uvAnimationScrollXOffset:{value:0},uvAnimationScrollYOffset:{value:0},uvAnimationRotationPhase:{value:0}},e.uniforms??{}]),this.setValues(e),this._uploadUniformsWorkaround(),this.customProgramCacheKey=()=>[...Object.entries(this._generateDefines()).map(([e,t])=>`${e}:${t}`),this.matcapTexture?`matcapTextureColorSpace:${uu(this.matcapTexture)}`:``,this.shadeMultiplyTexture?`shadeMultiplyTextureColorSpace:${uu(this.shadeMultiplyTexture)}`:``,this.rimMultiplyTexture?`rimMultiplyTextureColorSpace:${uu(this.rimMultiplyTexture)}`:``].join(`,`),this.onBeforeCompile=e=>{let t=Object.entries(nu(nu({},this._generateDefines()),this.defines)).filter(([e,t])=>!!t).map(([e,t])=>`#define ${e} ${t}`).join(`
`)+`
`;e.vertexShader=t+e.vertexShader,e.fragmentShader=t+e.fragmentShader}}get color(){return this.uniforms.litFactor.value}set color(e){this.uniforms.litFactor.value=e}get map(){return this.uniforms.map.value}set map(e){this.uniforms.map.value=e}get normalMap(){return this.uniforms.normalMap.value}set normalMap(e){this.uniforms.normalMap.value=e}get normalScale(){return this.uniforms.normalScale.value}set normalScale(e){this.uniforms.normalScale.value=e}get emissive(){return this.uniforms.emissive.value}set emissive(e){this.uniforms.emissive.value=e}get emissiveIntensity(){return this.uniforms.emissiveIntensity.value}set emissiveIntensity(e){this.uniforms.emissiveIntensity.value=e}get emissiveMap(){return this.uniforms.emissiveMap.value}set emissiveMap(e){this.uniforms.emissiveMap.value=e}get shadeColorFactor(){return this.uniforms.shadeColorFactor.value}set shadeColorFactor(e){this.uniforms.shadeColorFactor.value=e}get shadeMultiplyTexture(){return this.uniforms.shadeMultiplyTexture.value}set shadeMultiplyTexture(e){this.uniforms.shadeMultiplyTexture.value=e}get shadingShiftFactor(){return this.uniforms.shadingShiftFactor.value}set shadingShiftFactor(e){this.uniforms.shadingShiftFactor.value=e}get shadingShiftTexture(){return this.uniforms.shadingShiftTexture.value}set shadingShiftTexture(e){this.uniforms.shadingShiftTexture.value=e}get shadingShiftTextureScale(){return this.uniforms.shadingShiftTextureScale.value}set shadingShiftTextureScale(e){this.uniforms.shadingShiftTextureScale.value=e}get shadingToonyFactor(){return this.uniforms.shadingToonyFactor.value}set shadingToonyFactor(e){this.uniforms.shadingToonyFactor.value=e}get giEqualizationFactor(){return this.uniforms.giEqualizationFactor.value}set giEqualizationFactor(e){this.uniforms.giEqualizationFactor.value=e}get matcapFactor(){return this.uniforms.matcapFactor.value}set matcapFactor(e){this.uniforms.matcapFactor.value=e}get matcapTexture(){return this.uniforms.matcapTexture.value}set matcapTexture(e){this.uniforms.matcapTexture.value=e}get parametricRimColorFactor(){return this.uniforms.parametricRimColorFactor.value}set parametricRimColorFactor(e){this.uniforms.parametricRimColorFactor.value=e}get rimMultiplyTexture(){return this.uniforms.rimMultiplyTexture.value}set rimMultiplyTexture(e){this.uniforms.rimMultiplyTexture.value=e}get rimLightingMixFactor(){return this.uniforms.rimLightingMixFactor.value}set rimLightingMixFactor(e){this.uniforms.rimLightingMixFactor.value=e}get parametricRimFresnelPowerFactor(){return this.uniforms.parametricRimFresnelPowerFactor.value}set parametricRimFresnelPowerFactor(e){this.uniforms.parametricRimFresnelPowerFactor.value=e}get parametricRimLiftFactor(){return this.uniforms.parametricRimLiftFactor.value}set parametricRimLiftFactor(e){this.uniforms.parametricRimLiftFactor.value=e}get outlineWidthMultiplyTexture(){return this.uniforms.outlineWidthMultiplyTexture.value}set outlineWidthMultiplyTexture(e){this.uniforms.outlineWidthMultiplyTexture.value=e}get outlineWidthFactor(){return this.uniforms.outlineWidthFactor.value}set outlineWidthFactor(e){this.uniforms.outlineWidthFactor.value=e}get outlineColorFactor(){return this.uniforms.outlineColorFactor.value}set outlineColorFactor(e){this.uniforms.outlineColorFactor.value=e}get outlineLightingMixFactor(){return this.uniforms.outlineLightingMixFactor.value}set outlineLightingMixFactor(e){this.uniforms.outlineLightingMixFactor.value=e}get uvAnimationMaskTexture(){return this.uniforms.uvAnimationMaskTexture.value}set uvAnimationMaskTexture(e){this.uniforms.uvAnimationMaskTexture.value=e}get uvAnimationScrollXOffset(){return this.uniforms.uvAnimationScrollXOffset.value}set uvAnimationScrollXOffset(e){this.uniforms.uvAnimationScrollXOffset.value=e}get uvAnimationScrollYOffset(){return this.uniforms.uvAnimationScrollYOffset.value}set uvAnimationScrollYOffset(e){this.uniforms.uvAnimationScrollYOffset.value=e}get uvAnimationRotationPhase(){return this.uniforms.uvAnimationRotationPhase.value}set uvAnimationRotationPhase(e){this.uniforms.uvAnimationRotationPhase.value=e}get ignoreVertexColor(){return this._ignoreVertexColor}set ignoreVertexColor(e){this._ignoreVertexColor=e,this.needsUpdate=!0}get v0CompatShade(){return this._v0CompatShade}set v0CompatShade(e){this._v0CompatShade=e,this.needsUpdate=!0}get debugMode(){return this._debugMode}set debugMode(e){this._debugMode=e,this.needsUpdate=!0}get outlineWidthMode(){return this._outlineWidthMode}set outlineWidthMode(e){this._outlineWidthMode=e,this.needsUpdate=!0}get isOutline(){return this._isOutline}set isOutline(e){this._isOutline=e,this.needsUpdate=!0}get isMToonMaterial(){return!0}update(e){this._uploadUniformsWorkaround(),this._updateUVAnimation(e)}copy(e){return super.copy(e),this.map=e.map,this.normalMap=e.normalMap,this.emissiveMap=e.emissiveMap,this.shadeMultiplyTexture=e.shadeMultiplyTexture,this.shadingShiftTexture=e.shadingShiftTexture,this.matcapTexture=e.matcapTexture,this.rimMultiplyTexture=e.rimMultiplyTexture,this.outlineWidthMultiplyTexture=e.outlineWidthMultiplyTexture,this.uvAnimationMaskTexture=e.uvAnimationMaskTexture,this.normalMapType=e.normalMapType,this.uvAnimationScrollXSpeedFactor=e.uvAnimationScrollXSpeedFactor,this.uvAnimationScrollYSpeedFactor=e.uvAnimationScrollYSpeedFactor,this.uvAnimationRotationSpeedFactor=e.uvAnimationRotationSpeedFactor,this.ignoreVertexColor=e.ignoreVertexColor,this.v0CompatShade=e.v0CompatShade,this.debugMode=e.debugMode,this.outlineWidthMode=e.outlineWidthMode,this.isOutline=e.isOutline,this.needsUpdate=!0,this}_updateUVAnimation(e){this.uniforms.uvAnimationScrollXOffset.value+=e*this.uvAnimationScrollXSpeedFactor,this.uniforms.uvAnimationScrollYOffset.value+=e*this.uvAnimationScrollYSpeedFactor,this.uniforms.uvAnimationRotationPhase.value+=e*this.uvAnimationRotationSpeedFactor,this.uniforms.alphaTest.value=this.alphaTest,this.uniformsNeedUpdate=!0}_uploadUniformsWorkaround(){this.uniforms.opacity.value=this.opacity,this._updateTextureMatrix(this.uniforms.map,this.uniforms.mapUvTransform),this._updateTextureMatrix(this.uniforms.normalMap,this.uniforms.normalMapUvTransform),this._updateTextureMatrix(this.uniforms.emissiveMap,this.uniforms.emissiveMapUvTransform),this._updateTextureMatrix(this.uniforms.shadeMultiplyTexture,this.uniforms.shadeMultiplyTextureUvTransform),this._updateTextureMatrix(this.uniforms.shadingShiftTexture,this.uniforms.shadingShiftTextureUvTransform),this._updateTextureMatrix(this.uniforms.matcapTexture,this.uniforms.matcapTextureUvTransform),this._updateTextureMatrix(this.uniforms.rimMultiplyTexture,this.uniforms.rimMultiplyTextureUvTransform),this._updateTextureMatrix(this.uniforms.outlineWidthMultiplyTexture,this.uniforms.outlineWidthMultiplyTextureUvTransform),this._updateTextureMatrix(this.uniforms.uvAnimationMaskTexture,this.uniforms.uvAnimationMaskTextureUvTransform),this.uniformsNeedUpdate=!0}_generateDefines(){let e=this.outlineWidthMultiplyTexture!==null,t=this.map!==null||this.normalMap!==null||this.emissiveMap!==null||this.shadeMultiplyTexture!==null||this.shadingShiftTexture!==null||this.rimMultiplyTexture!==null||this.uvAnimationMaskTexture!==null;return{THREE_VRM_THREE_REVISION:180,OUTLINE:this._isOutline,MTOON_USE_UV:e||t,MTOON_UVS_VERTEX_ONLY:e&&!t,V0_COMPAT_SHADE:this._v0CompatShade,USE_SHADEMULTIPLYTEXTURE:this.shadeMultiplyTexture!==null,USE_SHADINGSHIFTTEXTURE:this.shadingShiftTexture!==null,USE_MATCAPTEXTURE:this.matcapTexture!==null,USE_RIMMULTIPLYTEXTURE:this.rimMultiplyTexture!==null,USE_OUTLINEWIDTHMULTIPLYTEXTURE:this._isOutline&&this.outlineWidthMultiplyTexture!==null,USE_UVANIMATIONMASKTEXTURE:this.uvAnimationMaskTexture!==null,IGNORE_VERTEX_COLOR:this._ignoreVertexColor===!0,DEBUG_NORMAL:this._debugMode===`normal`,DEBUG_LITSHADERATE:this._debugMode===`litShadeRate`,DEBUG_UV:this._debugMode===`uv`,OUTLINE_WIDTH_SCREEN:this._isOutline&&this._outlineWidthMode===lu.ScreenCoordinates}}_updateTextureMatrix(e,t){e.value&&(e.value.matrixAutoUpdate&&e.value.updateMatrix(),t.value.copy(e.value.matrix))}},fu=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),pu=class e{get name(){return e.EXTENSION_NAME}constructor(e,t={}){this.parser=e,this.materialType=t.materialType??du,this.renderOrderOffset=t.renderOrderOffset??0,this.v0CompatShade=t.v0CompatShade??!1,this.debugMode=t.debugMode??`none`,this._mToonMaterialSet=/* @__PURE__ */ new Set}beforeRoot(){return ru(this,null,function*(){this._removeUnlitExtensionIfMToonExists()})}afterRoot(e){return ru(this,null,function*(){e.userData.vrmMToonMaterials=Array.from(this._mToonMaterialSet)})}getMaterialType(e){return this._getMToonExtension(e)?this.materialType:null}extendMaterialParams(e,t){let n=this._getMToonExtension(e);return n?this._extendMaterialParams(n,t):null}loadMesh(e){return ru(this,null,function*(){let t=this.parser,n=t.json.meshes?.[e];if(n==null)throw Error(`MToonMaterialLoaderPlugin: Attempt to use meshes[${e}] of glTF but the mesh doesn't exist`);let r=n.primitives,i=yield t.loadMesh(e);if(r.length===1){let e=i,t=r[0].material;t!=null&&this._setupPrimitive(e,t)}else{let e=i;for(let t=0;t<r.length;t++){let n=e.children[t],i=r[t].material;i!=null&&this._setupPrimitive(n,i)}}return i})}_removeUnlitExtensionIfMToonExists(){this.parser.json.materials?.map((e,t)=>{var n;this._getMToonExtension(t)&&(n=e.extensions)!=null&&n.KHR_materials_unlit&&delete e.extensions.KHR_materials_unlit})}_getMToonExtension(t){let n=this.parser.json.materials?.[t];if(n==null){console.warn(`MToonMaterialLoaderPlugin: Attempt to use materials[${t}] of glTF but the material doesn't exist`);return}let r=n.extensions?.[e.EXTENSION_NAME];if(r==null)return;let i=r.specVersion;if(!fu.has(i))console.warn(`MToonMaterialLoaderPlugin: Unknown ${e.EXTENSION_NAME} specVersion "${i}"`);else return r}_extendMaterialParams(e,t){return ru(this,null,function*(){delete t.metalness,delete t.roughness;let n=new au(this.parser,t);n.assignPrimitive(`transparentWithZWrite`,e.transparentWithZWrite),n.assignColor(`shadeColorFactor`,e.shadeColorFactor),n.assignTexture(`shadeMultiplyTexture`,e.shadeMultiplyTexture,!0),n.assignPrimitive(`shadingShiftFactor`,e.shadingShiftFactor),n.assignTexture(`shadingShiftTexture`,e.shadingShiftTexture,!0),n.assignPrimitive(`shadingShiftTextureScale`,e.shadingShiftTexture?.scale),n.assignPrimitive(`shadingToonyFactor`,e.shadingToonyFactor),n.assignPrimitive(`giEqualizationFactor`,e.giEqualizationFactor),n.assignColor(`matcapFactor`,e.matcapFactor),n.assignTexture(`matcapTexture`,e.matcapTexture,!0),n.assignColor(`parametricRimColorFactor`,e.parametricRimColorFactor),n.assignTexture(`rimMultiplyTexture`,e.rimMultiplyTexture,!0),n.assignPrimitive(`rimLightingMixFactor`,e.rimLightingMixFactor),n.assignPrimitive(`parametricRimFresnelPowerFactor`,e.parametricRimFresnelPowerFactor),n.assignPrimitive(`parametricRimLiftFactor`,e.parametricRimLiftFactor),n.assignPrimitive(`outlineWidthMode`,e.outlineWidthMode),n.assignPrimitive(`outlineWidthFactor`,e.outlineWidthFactor),n.assignTexture(`outlineWidthMultiplyTexture`,e.outlineWidthMultiplyTexture,!1),n.assignColor(`outlineColorFactor`,e.outlineColorFactor),n.assignPrimitive(`outlineLightingMixFactor`,e.outlineLightingMixFactor),n.assignTexture(`uvAnimationMaskTexture`,e.uvAnimationMaskTexture,!1),n.assignPrimitive(`uvAnimationScrollXSpeedFactor`,e.uvAnimationScrollXSpeedFactor),n.assignPrimitive(`uvAnimationScrollYSpeedFactor`,e.uvAnimationScrollYSpeedFactor),n.assignPrimitive(`uvAnimationRotationSpeedFactor`,e.uvAnimationRotationSpeedFactor),n.assignPrimitive(`v0CompatShade`,this.v0CompatShade),n.assignPrimitive(`debugMode`,this.debugMode),yield n.pending})}_setupPrimitive(e,t){let n=this._getMToonExtension(t);n&&(e.renderOrder=this._parseRenderOrder(n)+this.renderOrderOffset,this._generateOutline(e),this._addToMaterialSet(e))}_shouldGenerateOutline(e){return typeof e.outlineWidthMode==`string`&&e.outlineWidthMode!==`none`&&typeof e.outlineWidthFactor==`number`&&e.outlineWidthFactor>0}_generateOutline(e){let t=e.material;if(!(t instanceof _t)||!this._shouldGenerateOutline(t))return;e.material=[t];let n=t.clone();n.name+=` (Outline)`,n.isOutline=!0,n.side=1,e.material.push(n);let r=e.geometry,i=r.index?r.index.count:r.attributes.position.count/3;r.addGroup(0,i,0),r.addGroup(0,i,1)}_addToMaterialSet(e){let t=e.material,n=/* @__PURE__ */ new Set;Array.isArray(t)?t.forEach(e=>n.add(e)):n.add(t);for(let e of n)this._mToonMaterialSet.add(e)}_parseRenderOrder(e){return(e.transparentWithZWrite?0:19)+(e.renderQueueOffsetNumber??0)}};pu.EXTENSION_NAME=`VRMC_materials_mtoon`;var mu=pu,hu=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),gu=class e{get name(){return e.EXTENSION_NAME}constructor(e){this.parser=e}extendMaterialParams(e,t){return hu(this,null,function*(){let n=this._getHDREmissiveMultiplierExtension(e);n!=null&&(console.warn("VRMMaterialsHDREmissiveMultiplierLoaderPlugin: `VRMC_materials_hdr_emissiveMultiplier` is archived. Use `KHR_materials_emissive_strength` instead."),t.emissiveIntensity=n.emissiveMultiplier)})}_getHDREmissiveMultiplierExtension(t){let n=this.parser.json.materials?.[t];if(n==null){console.warn(`VRMMaterialsHDREmissiveMultiplierLoaderPlugin: Attempt to use materials[${t}] of glTF but the material doesn't exist`);return}let r=n.extensions?.[e.EXTENSION_NAME];if(r!=null)return r}};gu.EXTENSION_NAME=`VRMC_materials_hdr_emissiveMultiplier`;var _u=gu,ed=Object.defineProperty,td=Object.defineProperties,nd=Object.getOwnPropertyDescriptors,rd=Object.getOwnPropertySymbols,id=Object.prototype.hasOwnProperty,ad=Object.prototype.propertyIsEnumerable,od=(e,t,n)=>t in e?ed(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n,sd=(e,t)=>{for(var n in t||={})id.call(t,n)&&od(e,n,t[n]);if(rd)for(var n of rd(t))ad.call(t,n)&&od(e,n,t[n]);return e},cd=(e,t)=>td(e,nd(t)),ld=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())});function ud(e){return e**2.2}var dd=class{get name(){return`VRMMaterialsV0CompatPlugin`}constructor(e){this.parser=e,this._renderQueueMapTransparent=/* @__PURE__ */ new Map,this._renderQueueMapTransparentZWrite=/* @__PURE__ */ new Map;let t=this.parser.json;t.extensionsUsed=t.extensionsUsed??[],t.extensionsUsed.indexOf(`KHR_texture_transform`)===-1&&t.extensionsUsed.push(`KHR_texture_transform`)}beforeRoot(){return ld(this,null,function*(){let e=this.parser.json,t=e.extensions?.VRM?.materialProperties;t&&(this._populateRenderQueueMap(t),t.forEach((t,n)=>{var r;let i=e.materials?.[n];if(i==null)console.warn(`VRMMaterialsV0CompatPlugin: Attempt to use materials[${n}] of glTF but the material doesn't exist`);else if(t.shader===`VRM/MToon`){let r=this._parseV0MToonProperties(t,i);e.materials[n]=r}else if((r=t.shader)!=null&&r.startsWith(`VRM/Unlit`)){let r=this._parseV0UnlitProperties(t,i);e.materials[n]=r}else t.shader===`VRM_USE_GLTFSHADER`||console.warn(`VRMMaterialsV0CompatPlugin: Unknown shader: ${t.shader}`)}))})}_parseV0MToonProperties(e,t){let n=e.keywordMap?._ALPHABLEND_ON??!1,r=e.floatProperties?._ZWrite===1&&n,i=this._v0ParseRenderQueue(e),a=e.keywordMap?._ALPHATEST_ON??!1,o=n?`BLEND`:a?`MASK`:`OPAQUE`,s=a?e.floatProperties?._Cutoff??.5:void 0,c=(e.floatProperties?._CullMode??2)===0,l=this._portTextureTransform(e),u=(e.vectorProperties?._Color??[1,1,1,1]).map((e,t)=>t===3?e:ud(e)),d=e.textureProperties?._MainTex,f=d==null?void 0:{index:d,extensions:sd({},l)},p=e.floatProperties?._BumpScale??1,m=e.textureProperties?._BumpMap,h=m==null?void 0:{index:m,scale:p,extensions:sd({},l)},g=(e.vectorProperties?._EmissionColor??[0,0,0,1]).map(ud),_=e.textureProperties?._EmissionMap,v=_==null?void 0:{index:_,extensions:sd({},l)},y=(e.vectorProperties?._ShadeColor??[.97,.81,.86,1]).map(ud),b=e.textureProperties?._ShadeTexture,x=b==null?void 0:{index:b,extensions:sd({},l)},S=e.floatProperties?._ShadeShift??0,C=e.floatProperties?._ShadeToony??.9;C=H.lerp(C,1,.5+.5*S),S=-S-(1-C);let w=e.floatProperties?._IndirectLightIntensity??.1,T=w?1-w:void 0,E=e.textureProperties?._SphereAdd,D=E==null?void 0:[1,1,1],O=E==null?void 0:{index:E},k=e.floatProperties?._RimLightingMix??0,ee=e.textureProperties?._RimTexture,A=ee==null?void 0:{index:ee,extensions:sd({},l)},te=(e.vectorProperties?._RimColor??[0,0,0,1]).map(ud),ne=e.floatProperties?._RimFresnelPower??1,j=e.floatProperties?._RimLift??0,re=[`none`,`worldCoordinates`,`screenCoordinates`][e.floatProperties?._OutlineWidthMode??0],ie=e.floatProperties?._OutlineWidth??0;ie=.01*ie;let ae=e.textureProperties?._OutlineWidthTexture,oe=ae==null?void 0:{index:ae,extensions:sd({},l)},se=(e.vectorProperties?._OutlineColor??[0,0,0]).map(ud),ce=(e.floatProperties?._OutlineColorMode??0)===1?e.floatProperties?._OutlineLightingMix??1:0,le=e.textureProperties?._UvAnimMaskTexture,ue=le==null?void 0:{index:le,extensions:sd({},l)},de=e.floatProperties?._UvAnimScrollX??0,fe=e.floatProperties?._UvAnimScrollY??0;fe!=null&&(fe=-fe);let M=e.floatProperties?._UvAnimRotation??0,pe={specVersion:`1.0`,transparentWithZWrite:r,renderQueueOffsetNumber:i,shadeColorFactor:y,shadeMultiplyTexture:x,shadingShiftFactor:S,shadingToonyFactor:C,giEqualizationFactor:T,matcapFactor:D,matcapTexture:O,rimLightingMixFactor:k,rimMultiplyTexture:A,parametricRimColorFactor:te,parametricRimFresnelPowerFactor:ne,parametricRimLiftFactor:j,outlineWidthMode:re,outlineWidthFactor:ie,outlineWidthMultiplyTexture:oe,outlineColorFactor:se,outlineLightingMixFactor:ce,uvAnimationMaskTexture:ue,uvAnimationScrollXSpeedFactor:de,uvAnimationScrollYSpeedFactor:fe,uvAnimationRotationSpeedFactor:M};return cd(sd({},t),{pbrMetallicRoughness:{baseColorFactor:u,baseColorTexture:f},normalTexture:h,emissiveTexture:v,emissiveFactor:g,alphaMode:o,alphaCutoff:s,doubleSided:c,extensions:{VRMC_materials_mtoon:pe}})}_parseV0UnlitProperties(e,t){let n=e.shader===`VRM/UnlitTransparentZWrite`,r=e.shader===`VRM/UnlitTransparent`||n,i=this._v0ParseRenderQueue(e),a=e.shader===`VRM/UnlitCutout`,o=r?`BLEND`:a?`MASK`:`OPAQUE`,s=a?e.floatProperties?._Cutoff??.5:void 0,c=this._portTextureTransform(e),l=(e.vectorProperties?._Color??[1,1,1,1]).map(ud),u=e.textureProperties?._MainTex,d=u==null?void 0:{index:u,extensions:sd({},c)},f={specVersion:`1.0`,transparentWithZWrite:n,renderQueueOffsetNumber:i,shadeColorFactor:l,shadeMultiplyTexture:d};return cd(sd({},t),{pbrMetallicRoughness:{baseColorFactor:l,baseColorTexture:d},alphaMode:o,alphaCutoff:s,extensions:{VRMC_materials_mtoon:f}})}_portTextureTransform(e){let t=e.vectorProperties?._MainTex;if(t==null)return{};let n=[t?.[0]??0,t?.[1]??0],r=[t?.[2]??1,t?.[3]??1];return n[1]=1-r[1]-n[1],{KHR_texture_transform:{offset:n,scale:r}}}_v0ParseRenderQueue(e){let t=e.shader===`VRM/UnlitTransparentZWrite`,n=e.keywordMap?._ALPHABLEND_ON!=null||e.shader===`VRM/UnlitTransparent`||t,r=e.floatProperties?._ZWrite===1||t,i=0;if(n){let t=e.renderQueue;t!=null&&(i=r?this._renderQueueMapTransparentZWrite.get(t):this._renderQueueMapTransparent.get(t))}return i}_populateRenderQueueMap(e){let t=/* @__PURE__ */ new Set,n=/* @__PURE__ */ new Set;e.forEach(e=>{let r=e.shader===`VRM/UnlitTransparentZWrite`,i=e.keywordMap?._ALPHABLEND_ON!=null||e.shader===`VRM/UnlitTransparent`||r,a=e.floatProperties?._ZWrite===1||r;if(i){let r=e.renderQueue;r!=null&&(a?n.add(r):t.add(r))}}),t.size>10&&console.warn(`VRMMaterialsV0CompatPlugin: This VRM uses ${t.size} render queues for Transparent materials while VRM 1.0 only supports up to 10 render queues. The model might not be rendered correctly.`),n.size>10&&console.warn(`VRMMaterialsV0CompatPlugin: This VRM uses ${n.size} render queues for TransparentZWrite materials while VRM 1.0 only supports up to 10 render queues. The model might not be rendered correctly.`),Array.from(t).sort().forEach((e,n)=>{let r=Math.min(Math.max(n-t.size+1,-9),0);this._renderQueueMapTransparent.set(e,r)}),Array.from(n).sort().forEach((e,t)=>{let n=Math.min(Math.max(t,0),9);this._renderQueueMapTransparentZWrite.set(e,n)})}},fd=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),pd=new U,md=class extends rr{constructor(e){super(),this._attrPosition=new z(new Float32Array([0,0,0,0,0,0]),3),this._attrPosition.setUsage(fn);let t=new L;t.setAttribute(`position`,this._attrPosition);let n=new ai({color:0xff00ff,depthTest:!1,depthWrite:!1});this._line=new mr(t,n),this.add(this._line),this.constraint=e}updateMatrixWorld(e){pd.setFromMatrixPosition(this.constraint.destination.matrixWorld),this._attrPosition.setXYZ(0,pd.x,pd.y,pd.z),this.constraint.source&&pd.setFromMatrixPosition(this.constraint.source.matrixWorld),this._attrPosition.setXYZ(1,pd.x,pd.y,pd.z),this._attrPosition.needsUpdate=!0,super.updateMatrixWorld(e)}};function hd(e,t){return t.set(e.elements[12],e.elements[13],e.elements[14])}var gd=new U,_d=new U;function ef(e,t){return e.decompose(gd,t,_d),t}function tf(e){return e.invert?e.invert():e.inverse(),e}var nf=class{constructor(e,t){this.destination=e,this.source=t,this.weight=1}},rf=new U,af=new U,of=new U,sf=new I,cf=new I,lf=new I,uf=class extends nf{get aimAxis(){return this._aimAxis}set aimAxis(e){this._aimAxis=e,this._v3AimAxis.set(e===`PositiveX`?1:e===`NegativeX`?-1:0,e===`PositiveY`?1:e===`NegativeY`?-1:0,e===`PositiveZ`?1:e===`NegativeZ`?-1:0)}get dependencies(){let e=/* @__PURE__ */ new Set([this.source]);return this.destination.parent&&e.add(this.destination.parent),e}constructor(e,t){super(e,t),this._aimAxis=`PositiveX`,this._v3AimAxis=new U(1,0,0),this._dstRestQuat=new I}setInitState(){this._dstRestQuat.copy(this.destination.quaternion)}update(){this.destination.updateWorldMatrix(!0,!1),this.source.updateWorldMatrix(!0,!1);let e=sf.identity(),t=cf.identity();this.destination.parent&&(ef(this.destination.parent.matrixWorld,e),tf(t.copy(e)));let n=rf.copy(this._v3AimAxis).applyQuaternion(this._dstRestQuat).applyQuaternion(e),r=hd(this.source.matrixWorld,af).sub(hd(this.destination.matrixWorld,of)).normalize(),i=lf.setFromUnitVectors(n,r).premultiply(t).multiply(e).multiply(this._dstRestQuat);this.destination.quaternion.copy(this._dstRestQuat).slerp(i,this.weight)}};function df(e,t){let n=[e],r=e.parent;for(;r!==null;)n.unshift(r),r=r.parent;n.forEach(e=>{t(e)})}var ff=class{constructor(){this._constraints=/* @__PURE__ */ new Set,this._objectConstraintsMap=/* @__PURE__ */ new Map}get constraints(){return this._constraints}addConstraint(e){this._constraints.add(e);let t=this._objectConstraintsMap.get(e.destination);t??(t=/* @__PURE__ */ new Set,this._objectConstraintsMap.set(e.destination,t)),t.add(e)}deleteConstraint(e){this._constraints.delete(e),this._objectConstraintsMap.get(e.destination).delete(e)}setInitState(){let e=/* @__PURE__ */ new Set,t=/* @__PURE__ */ new Set;for(let n of this._constraints)this._processConstraint(n,e,t,e=>e.setInitState())}update(){let e=/* @__PURE__ */ new Set,t=/* @__PURE__ */ new Set;for(let n of this._constraints)this._processConstraint(n,e,t,e=>e.update())}_processConstraint(e,t,n,r){if(n.has(e))return;if(t.has(e))throw Error(`VRMNodeConstraintManager: Circular dependency detected while updating constraints`);t.add(e);let i=e.dependencies;for(let e of i)df(e,e=>{let i=this._objectConstraintsMap.get(e);if(i)for(let e of i)this._processConstraint(e,t,n,r)});r(e),n.add(e)}},pf=new I,mf=new I,hf=class extends nf{get dependencies(){return/* @__PURE__ */ new Set([this.source])}constructor(e,t){super(e,t),this._dstRestQuat=new I,this._invSrcRestQuat=new I}setInitState(){this._dstRestQuat.copy(this.destination.quaternion),tf(this._invSrcRestQuat.copy(this.source.quaternion))}update(){let e=pf.copy(this._invSrcRestQuat).multiply(this.source.quaternion),t=mf.copy(this._dstRestQuat).multiply(e);this.destination.quaternion.copy(this._dstRestQuat).slerp(t,this.weight)}},gf=new U,_f=new I,ep=new I,tp=class extends nf{get rollAxis(){return this._rollAxis}set rollAxis(e){this._rollAxis=e,this._v3RollAxis.set(+(e===`X`),+(e===`Y`),+(e===`Z`))}get dependencies(){return/* @__PURE__ */ new Set([this.source])}constructor(e,t){super(e,t),this._rollAxis=`X`,this._v3RollAxis=new U(1,0,0),this._dstRestQuat=new I,this._invDstRestQuat=new I,this._invSrcRestQuatMulDstRestQuat=new I}setInitState(){this._dstRestQuat.copy(this.destination.quaternion),tf(this._invDstRestQuat.copy(this._dstRestQuat)),tf(this._invSrcRestQuatMulDstRestQuat.copy(this.source.quaternion)).multiply(this._dstRestQuat)}update(){let e=_f.copy(this._invDstRestQuat).multiply(this.source.quaternion).multiply(this._invSrcRestQuatMulDstRestQuat),t=gf.copy(this._v3RollAxis).applyQuaternion(e),n=ep.setFromUnitVectors(t,this._v3RollAxis).premultiply(this._dstRestQuat).multiply(e);this.destination.quaternion.copy(this._dstRestQuat).slerp(n,this.weight)}},np=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),rp=class e{get name(){return e.EXTENSION_NAME}constructor(e,t){this.parser=e,this.helperRoot=t?.helperRoot}afterRoot(e){return fd(this,null,function*(){e.userData.vrmNodeConstraintManager=yield this._import(e)})}_import(t){return fd(this,null,function*(){let n=this.parser.json;if(n.extensionsUsed?.indexOf(e.EXTENSION_NAME)===-1)return null;let r=new ff,i=yield this.parser.getDependencies(`node`);return i.forEach((t,a)=>{let o=n.nodes[a]?.extensions?.[e.EXTENSION_NAME];if(o==null)return;let s=o.specVersion;if(!np.has(s)){console.warn(`VRMNodeConstraintLoaderPlugin: Unknown ${e.EXTENSION_NAME} specVersion "${s}"`);return}let c=o.constraint;if(c.roll!=null){let e=this._importRollConstraint(t,i,c.roll);r.addConstraint(e)}else if(c.aim!=null){let e=this._importAimConstraint(t,i,c.aim);r.addConstraint(e)}else if(c.rotation!=null){let e=this._importRotationConstraint(t,i,c.rotation);r.addConstraint(e)}}),t.scene.updateMatrixWorld(),r.setInitState(),r})}_importRollConstraint(e,t,n){let{source:r,rollAxis:i,weight:a}=n,o=new tp(e,t[r]);if(i!=null&&(o.rollAxis=i),a!=null&&(o.weight=a),this.helperRoot){let e=new md(o);this.helperRoot.add(e)}return o}_importAimConstraint(e,t,n){let{source:r,aimAxis:i,weight:a}=n,o=new uf(e,t[r]);if(i!=null&&(o.aimAxis=i),a!=null&&(o.weight=a),this.helperRoot){let e=new md(o);this.helperRoot.add(e)}return o}_importRotationConstraint(e,t,n){let{source:r,weight:i}=n,a=new hf(e,t[r]);if(i!=null&&(a.weight=i),this.helperRoot){let e=new md(a);this.helperRoot.add(e)}return a}};rp.EXTENSION_NAME=`VRMC_node_constraint`;var ip=rp,ap=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),op=class{},sp=new U,cp=new U,lp=class extends op{get type(){return`capsule`}constructor(e){super(),this.offset=e?.offset??new U(0,0,0),this.tail=e?.tail??new U(0,0,0),this.radius=e?.radius??0,this.inside=e?.inside??!1}calculateCollision(e,t,n,r){sp.setFromMatrixPosition(e),cp.subVectors(this.tail,this.offset).applyMatrix4(e),cp.sub(sp);let i=cp.lengthSq();r.copy(t).sub(sp);let a=cp.dot(r);a<=0||(i<=a||cp.multiplyScalar(a/i),r.sub(cp));let o=r.length(),s=this.inside?this.radius-n-o:o-n-this.radius;return s<0&&(r.multiplyScalar(1/o),this.inside&&r.negate()),s}},up=new U,dp=new F,fp=class extends op{get type(){return`plane`}constructor(e){super(),this.offset=e?.offset??new U(0,0,0),this.normal=e?.normal??new U(0,0,1)}calculateCollision(e,t,n,r){r.setFromMatrixPosition(e),r.negate().add(t),dp.getNormalMatrix(e),up.copy(this.normal).applyNormalMatrix(dp).normalize();let i=r.dot(up)-n;return r.copy(up),i}},pp=new U,mp=class extends op{get type(){return`sphere`}constructor(e){super(),this.offset=e?.offset??new U(0,0,0),this.radius=e?.radius??0,this.inside=e?.inside??!1}calculateCollision(e,t,n,r){r.subVectors(t,pp.setFromMatrixPosition(e));let i=r.length(),a=this.inside?this.radius-n-i:i-n-this.radius;return a<0&&(r.multiplyScalar(1/i),this.inside&&r.negate()),a}},hp=new U,gp=class extends L{constructor(e){super(),this.worldScale=1,this._currentRadius=0,this._currentOffset=new U,this._currentTail=new U,this._shape=e,this._attrPos=new z(/* @__PURE__ */ new Float32Array(396),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(/* @__PURE__ */ new Uint16Array(264),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1,t=this._shape.radius/this.worldScale;this._currentRadius!==t&&(this._currentRadius=t,e=!0),this._currentOffset.equals(this._shape.offset)||(this._currentOffset.copy(this._shape.offset),e=!0);let n=hp.copy(this._shape.tail).divideScalar(this.worldScale);this._currentTail.distanceToSquared(n)>1e-10&&(this._currentTail.copy(n),e=!0),e&&this._buildPosition()}_buildPosition(){hp.copy(this._currentTail).sub(this._currentOffset);let e=hp.length()/this._currentRadius;for(let t=0;t<=16;t++){let n=t/16*Math.PI;this._attrPos.setXYZ(t,-Math.sin(n),-Math.cos(n),0),this._attrPos.setXYZ(17+t,e+Math.sin(n),Math.cos(n),0),this._attrPos.setXYZ(34+t,-Math.sin(n),0,-Math.cos(n)),this._attrPos.setXYZ(51+t,e+Math.sin(n),0,Math.cos(n))}for(let t=0;t<32;t++){let n=t/16*Math.PI;this._attrPos.setXYZ(68+t,0,Math.sin(n),Math.cos(n)),this._attrPos.setXYZ(100+t,e,Math.sin(n),Math.cos(n))}let t=Math.atan2(hp.y,Math.sqrt(hp.x*hp.x+hp.z*hp.z)),n=-Math.atan2(hp.z,hp.x);this.rotateZ(t),this.rotateY(n),this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentOffset.x,this._currentOffset.y,this._currentOffset.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<34;e++){let t=(e+1)%34;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(68+e*2,34+e,34+t)}for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(136+e*2,68+e,68+t),this._attrIndex.setXY(200+e*2,100+e,100+t)}this._attrIndex.needsUpdate=!0}},_p=class extends L{constructor(e){super(),this.worldScale=1,this._currentOffset=new U,this._currentNormal=new U,this._shape=e,this._attrPos=new z(/* @__PURE__ */ new Float32Array(18),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(/* @__PURE__ */ new Uint16Array(10),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1;this._currentOffset.equals(this._shape.offset)||(this._currentOffset.copy(this._shape.offset),e=!0),this._currentNormal.equals(this._shape.normal)||(this._currentNormal.copy(this._shape.normal),e=!0),e&&this._buildPosition()}_buildPosition(){this._attrPos.setXYZ(0,-.5,-.5,0),this._attrPos.setXYZ(1,.5,-.5,0),this._attrPos.setXYZ(2,.5,.5,0),this._attrPos.setXYZ(3,-.5,.5,0),this._attrPos.setXYZ(4,0,0,0),this._attrPos.setXYZ(5,0,0,.25),this.translate(this._currentOffset.x,this._currentOffset.y,this._currentOffset.z),this.lookAt(this._currentNormal),this._attrPos.needsUpdate=!0}_buildIndex(){this._attrIndex.setXY(0,0,1),this._attrIndex.setXY(2,1,2),this._attrIndex.setXY(4,2,3),this._attrIndex.setXY(6,3,0),this._attrIndex.setXY(8,4,5),this._attrIndex.needsUpdate=!0}},em=class extends L{constructor(e){super(),this.worldScale=1,this._currentRadius=0,this._currentOffset=new U,this._shape=e,this._attrPos=new z(/* @__PURE__ */ new Float32Array(288),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(/* @__PURE__ */ new Uint16Array(192),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1,t=this._shape.radius/this.worldScale;this._currentRadius!==t&&(this._currentRadius=t,e=!0),this._currentOffset.equals(this._shape.offset)||(this._currentOffset.copy(this._shape.offset),e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<32;e++){let t=e/16*Math.PI;this._attrPos.setXYZ(e,Math.cos(t),Math.sin(t),0),this._attrPos.setXYZ(32+e,0,Math.cos(t),Math.sin(t)),this._attrPos.setXYZ(64+e,Math.sin(t),0,Math.cos(t))}this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentOffset.x,this._currentOffset.y,this._currentOffset.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(64+e*2,32+e,32+t),this._attrIndex.setXY(128+e*2,64+e,64+t)}this._attrIndex.needsUpdate=!0}},tm=new U,nm=class extends rr{constructor(e){if(super(),this.matrixAutoUpdate=!1,this.collider=e,this.collider.shape instanceof mp)this._geometry=new em(this.collider.shape);else if(this.collider.shape instanceof lp)this._geometry=new gp(this.collider.shape);else if(this.collider.shape instanceof fp)this._geometry=new _p(this.collider.shape);else throw Error(`VRMSpringBoneColliderHelper: Unknown collider shape type detected`);let t=new ai({color:0xff00ff,depthTest:!1,depthWrite:!1});this._line=new ri(this._geometry,t),this.add(this._line)}dispose(){this._geometry.dispose()}updateMatrixWorld(e){this.collider.updateWorldMatrix(!0,!1),this.matrix.copy(this.collider.matrixWorld);let t=this.matrix.elements;this._geometry.worldScale=tm.set(t[0],t[1],t[2]).length(),this._geometry.update(),super.updateMatrixWorld(e)}},rm=class extends L{constructor(e){super(),this.worldScale=1,this._currentRadius=0,this._currentTail=new U,this._springBone=e,this._attrPos=new z(/* @__PURE__ */ new Float32Array(294),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(/* @__PURE__ */ new Uint16Array(194),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1,t=this._springBone.settings.hitRadius/this.worldScale;this._currentRadius!==t&&(this._currentRadius=t,e=!0),this._currentTail.equals(this._springBone.initialLocalChildPosition)||(this._currentTail.copy(this._springBone.initialLocalChildPosition),e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<32;e++){let t=e/16*Math.PI;this._attrPos.setXYZ(e,Math.cos(t),Math.sin(t),0),this._attrPos.setXYZ(32+e,0,Math.cos(t),Math.sin(t)),this._attrPos.setXYZ(64+e,Math.sin(t),0,Math.cos(t))}this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.setXYZ(96,0,0,0),this._attrPos.setXYZ(97,this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(64+e*2,32+e,32+t),this._attrIndex.setXY(128+e*2,64+e,64+t)}this._attrIndex.setXY(192,96,97),this._attrIndex.needsUpdate=!0}},im=new U,am=class extends rr{constructor(e){super(),this.matrixAutoUpdate=!1,this.springBone=e,this._geometry=new rm(this.springBone);let t=new ai({color:0xffff00,depthTest:!1,depthWrite:!1});this._line=new ri(this._geometry,t),this.add(this._line)}dispose(){this._geometry.dispose()}updateMatrixWorld(e){this.springBone.bone.updateWorldMatrix(!0,!1),this.matrix.copy(this.springBone.bone.matrixWorld);let t=this.matrix.elements;this._geometry.worldScale=im.set(t[0],t[1],t[2]).length(),this._geometry.update(),super.updateMatrixWorld(e)}},om=new U(1,0,0),sm=new U(0,1,0),cm=new U(0,-1,0),lm=new I,um=class{get internalTotalRotationCache(){return this._totalRotationCache}constructor(){this.rotation=new I,this._totalRotationCache=new I,this._totalRotationInvCache=new I}internalPrecalcRotation(e,t){t.equals(cm)?lm.setFromAxisAngle(om,Math.PI):lm.setFromUnitVectors(sm,t),this._totalRotationCache.copy(e).multiply(lm).multiply(this.rotation),this._totalRotationInvCache.copy(this._totalRotationCache).invert()}},dm=Math.sqrt(2**-52),fm=class extends um{constructor(e){super(),this.angle=H.clamp(e?.angle??Math.PI,0,Math.PI),this.rotation=e?.rotation??new I}calculateLimit(e){e.applyQuaternion(this._totalRotationInvCache);let t=Math.cos(this.angle),n=!1;if(e.y<t){n=!0;let r=1-e.y*e.y;if(r<dm)e.x=0,e.z=Math.sqrt(1-t*t);else{let n=Math.sqrt((1-t*t)/r);e.x*=n,e.z*=n}e.y=t}return e.applyQuaternion(this._totalRotationCache),n}},pm=4,q=4*pm,mm=class extends L{constructor(e){super(),this._limit=e,this._currentAngle=e.angle,this._attrPos=new z(new Float32Array(3*(q+1)),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(new Uint16Array(2*(q+4)),1),this.setIndex(this._attrIndex),this._buildIndex(),this._buildPosition()}update(){let e=!1;this._currentAngle!==this._limit.angle&&(this._currentAngle=this._limit.angle,e=!0),e&&this._buildPosition()}_buildPosition(){let e=Math.cos(this._currentAngle),t=Math.sin(this._currentAngle);for(let n=0;n<q;n++){let r=2*Math.PI*(n/q);this._attrPos.setXYZ(n,t*Math.cos(r),e,t*Math.sin(r))}this._attrPos.setXYZ(q,0,0,0),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<q;e++){let t=(e+1)%q;this._attrIndex.setXY(e*2,e,t)}this._attrIndex.setXY(q*2,q,0),this._attrIndex.setXY(q*2+2,q,pm),this._attrIndex.setXY(q*2+4,q,2*pm),this._attrIndex.setXY(q*2+6,q,3*pm),this._attrIndex.needsUpdate=!0}},hm=Math.sqrt(2**-52),gm=class extends um{constructor(e){super(),this.angle=H.clamp(e?.angle??Math.PI,0,Math.PI),this.rotation=e?.rotation??new I}calculateLimit(e){e.applyQuaternion(this._totalRotationInvCache);let t=!1,n=e.y*e.y+e.z*e.z;if(n<hm)t=!0,e.set(0,1,0);else{if(e.x!==0){t=!0;let r=1/Math.sqrt(n);e.set(0,e.y*r,e.z*r)}let r=Math.cos(this.angle);if(e.y<r){t=!0;let n=Math.sqrt(1-r*r),i=e.z<0?-1:1;e.y=r,e.z=n*i}}return e.applyQuaternion(this._totalRotationCache),t}},_m=17,eh=class extends L{constructor(e){super(),this._limit=e,this._currentAngle=e.angle,this._attrPos=new z(new Float32Array(3*(_m+1)),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(new Uint16Array(2*(_m+1)),1),this.setIndex(this._attrIndex),this._buildIndex(),this._buildPosition()}update(){let e=!1;this._currentAngle!==this._limit.angle&&(this._currentAngle=this._limit.angle,e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<_m;e++){let t=this._currentAngle*(2*(e/(_m-1))-1);this._attrPos.setXYZ(e,0,Math.cos(t),Math.sin(t))}this._attrPos.setXYZ(_m,0,0,0),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<_m-1;e++)this._attrIndex.setXY(e*2,e,e+1);this._attrIndex.setXY(_m*2-2,_m-1,_m),this._attrIndex.setXY(_m*2,_m,0),this._attrIndex.needsUpdate=!0}},th=Math.sqrt(2**-52),nh=class extends um{constructor(e){super(),this.pitch=H.clamp(e?.pitch??Math.PI,0,Math.PI),this.yaw=H.clamp(e?.yaw??Math.PI/2,0,Math.PI/2),this.rotation=e?.rotation??new I}calculateLimit(e){e.applyQuaternion(this._totalRotationInvCache);let t=!1,n;n=e.y<-1+th?Math.PI:Math.abs(e.x)>1-th?0:Math.atan2(e.z,e.y);let r=Math.asin(H.clamp(e.x,-1,1));Math.abs(n)>this.pitch&&(t=!0,n=this.pitch*Math.sign(n)),Math.abs(r)>this.yaw&&(t=!0,r=this.yaw*Math.sign(r));let i=Math.cos(r),a=Math.sin(r);return e.set(a,i*Math.cos(n),i*Math.sin(n)),e.applyQuaternion(this._totalRotationCache),t}},J=17,rh=class extends L{constructor(e){super(),this._limit=e,this._currentPitch=e.pitch,this._currentYaw=e.yaw,this._attrPos=new z(new Float32Array(3*(J+4*(J-1)+1)),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new z(new Uint16Array(2*(5*(J-1)+6)),1),this.setIndex(this._attrIndex),this._buildIndex(),this._buildPosition()}update(){let e=!1;this._currentPitch!==this._limit.pitch&&(this._currentPitch=this._limit.pitch,e=!0),this._currentYaw!==this._limit.yaw&&(this._currentYaw=this._limit.yaw,e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<J;e++){let t=this._currentPitch*(2*(e/(J-1))-1);this._attrPos.setXYZ(e,0,Math.cos(t),Math.sin(t))}{let e=Math.cos(this._currentYaw),t=Math.sin(this._currentYaw);for(let n=0;n<J-1;n++){let r=this._currentPitch*(2*(n/(J-1))-1),i=Math.cos(r),a=Math.sin(r);this._attrPos.setXYZ(J+n,t,e*i,e*a),this._attrPos.setXYZ(J+2*(J-1)+n,-t,e*i,-e*a)}}{let e=Math.cos(this._currentPitch),t=Math.sin(this._currentPitch);for(let n=0;n<J-1;n++){let r=this._currentYaw*(2*(n/(J-1))-1),i=Math.cos(r),a=Math.sin(r);this._attrPos.setXYZ(J+J-1+n,-a,i*e,i*t),this._attrPos.setXYZ(J+3*(J-1)+n,a,i*e,-i*t)}}this._attrPos.setXYZ(J+4*(J-1),0,0,0),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<J-1;e++)this._attrIndex.setXY(e*2,e,e+1);for(let e=0;e<4*(J-1);e++){let t=(e+1)%(4*(J-1));this._attrIndex.setXY(2*(J-1+e),J+e,J+t)}this._attrIndex.setXY(2*(5*(J-1)),J+4*(J-1),0),this._attrIndex.setXY(2*(5*(J-1)+1),J+4*(J-1),J-1),this._attrIndex.setXY(2*(5*(J-1)+2),J+4*(J-1),J),this._attrIndex.setXY(2*(5*(J-1)+3),J+4*(J-1),J+(J-1)),this._attrIndex.setXY(2*(5*(J-1)+4),J+4*(J-1),J+2*(J-1)),this._attrIndex.setXY(2*(5*(J-1)+5),J+4*(J-1),J+3*(J-1)),this._attrIndex.needsUpdate=!0}},ih=new U,ah=new U,oh=class extends rr{constructor(e,t){if(super(),this.matrixAutoUpdate=!1,this.limit=e,this.joint=t,this.limit instanceof fm)this._geometry=new mm(this.limit);else if(this.limit instanceof gm)this._geometry=new eh(this.limit);else if(this.limit instanceof nh)this._geometry=new rh(this.limit);else throw Error(`VRMSpringBoneLimitHelper: Unknown limit type detected`);let n=new ai({color:65535,depthTest:!1,depthWrite:!1});this._line=new ri(this._geometry,n),this.add(this._line)}dispose(){this._geometry.dispose()}updateMatrixWorld(e){this.joint.bone.updateWorldMatrix(!0,!1),this.joint.bone.getWorldPosition(ih),ah.setScalar(.5*this.joint.worldSpaceBoneLength),this.matrix.compose(ih,this.limit.internalTotalRotationCache,ah),this._geometry.update(),super.updateMatrixWorld(e)}},sh=class extends sn{constructor(e){super(),this.colliderMatrix=new P,this.shape=e}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),ch(this.colliderMatrix,this.matrixWorld,this.shape.offset)}};function ch(e,t,n){let r=t.elements;e.copy(t),n&&(e.elements[12]=r[0]*n.x+r[4]*n.y+r[8]*n.z+r[12],e.elements[13]=r[1]*n.x+r[5]*n.y+r[9]*n.z+r[13],e.elements[14]=r[2]*n.x+r[6]*n.y+r[10]*n.z+r[14])}var lh=new P;function uh(e){return e.invert?e.invert():e.getInverse(lh.copy(e)),e}var dh=class{constructor(e){this._inverseCache=new P,this._shouldUpdateInverse=!0,this.matrix=e;let t={set:(e,t,n)=>(this._shouldUpdateInverse=!0,e[t]=n,!0)};this._originalElements=e.elements,e.elements=new Proxy(e.elements,t)}get inverse(){return this._shouldUpdateInverse&&=(uh(this._inverseCache.copy(this.matrix)),!1),this._inverseCache}revert(){this.matrix.elements=this._originalElements}},fh=new U,ph=new U;function mh(e,t){return e.matrixWorld.decompose(fh,t,ph),t}var hh=new P,gh=new U,_h=new U,eg=new I,tg=new P,ng=new P,rg=new U,ig=new U,ag=class{constructor(e,t,n={},r=[]){this._currentTail=new U,this._prevTail=new U,this._boneAxis=new U,this._worldSpaceBoneLength=0,this._center=null,this._initialLocalMatrix=new P,this._initialLocalRotation=new I,this._initialLocalChildPosition=new U,this.bone=e,this.bone.matrixAutoUpdate=!1,this.child=t,this.settings={hitRadius:n.hitRadius??0,stiffness:n.stiffness??1,gravityPower:n.gravityPower??0,gravityDir:n.gravityDir?.clone()??new U(0,-1,0),dragForce:n.dragForce??.4},this.limit=null,this.colliderGroups=r}get worldSpaceBoneLength(){return this._worldSpaceBoneLength}get dependencies(){let e=/* @__PURE__ */ new Set,t=this.bone.parent;t&&e.add(t);for(let t=0;t<this.colliderGroups.length;t++)for(let n=0;n<this.colliderGroups[t].colliders.length;n++)e.add(this.colliderGroups[t].colliders[n]);return e}get center(){return this._center}set center(e){var t;(t=this._center)!=null&&t.userData.inverseCacheProxy&&(this._center.userData.inverseCacheProxy.revert(),delete this._center.userData.inverseCacheProxy),this._center=e,this._center&&(this._center.userData.inverseCacheProxy||(this._center.userData.inverseCacheProxy=new dh(this._center.matrixWorld)))}get initialLocalChildPosition(){return this._initialLocalChildPosition}get _parentMatrixWorld(){return this.bone.parent?this.bone.parent.matrixWorld:hh}setInitState(){this._initialLocalMatrix.copy(this.bone.matrix),this._initialLocalRotation.copy(this.bone.quaternion),this.child?this._initialLocalChildPosition.copy(this.child.position):this._initialLocalChildPosition.copy(this.bone.position).normalize().multiplyScalar(.07);let e=this._getMatrixWorldToCenter();this.bone.localToWorld(this._currentTail.copy(this._initialLocalChildPosition)).applyMatrix4(e),this._prevTail.copy(this._currentTail),this._boneAxis.copy(this._initialLocalChildPosition).normalize()}reset(){this.bone.quaternion.copy(this._initialLocalRotation),this.bone.updateMatrix(),this.bone.matrixWorld.multiplyMatrices(this._parentMatrixWorld,this.bone.matrix);let e=this._getMatrixWorldToCenter();this.bone.localToWorld(this._currentTail.copy(this._initialLocalChildPosition)).applyMatrix4(e),this._prevTail.copy(this._currentTail)}update(e){var t;if(e<=0)return;this._calcWorldSpaceBoneLength(),tg.copy(this._parentMatrixWorld).multiply(this._initialLocalMatrix),ng.copy(tg).invert(),rg.setFromMatrixPosition(this.bone.matrixWorld),this.limit&&(this.bone.parent?mh(this.bone.parent,eg):eg.identity(),eg.multiply(this._initialLocalRotation).normalize(),this.limit.internalPrecalcRotation(eg,this._boneAxis));let n=_h.copy(this._boneAxis).transformDirection(tg);ig.copy(this._currentTail).add(gh.subVectors(this._currentTail,this._prevTail).multiplyScalar(1-this.settings.dragForce)).applyMatrix4(this._getMatrixCenterToWorld()).addScaledVector(n,this.settings.stiffness*e).addScaledVector(this.settings.gravityDir,this.settings.gravityPower*e),ig.sub(rg).normalize(),(t=this.limit)==null||t.calculateLimit(ig),ig.multiplyScalar(this._worldSpaceBoneLength).add(rg),this._collision(ig),this._prevTail.copy(this._currentTail),this._currentTail.copy(ig).applyMatrix4(this._getMatrixWorldToCenter()),this.bone.quaternion.setFromUnitVectors(this._boneAxis,gh.copy(ig).applyMatrix4(ng).normalize()).premultiply(this._initialLocalRotation),this.bone.updateMatrix(),this.bone.matrixWorld.multiplyMatrices(this._parentMatrixWorld,this.bone.matrix)}_collision(e){var t;for(let n=0;n<this.colliderGroups.length;n++)for(let r=0;r<this.colliderGroups[n].colliders.length;r++){let i=this.colliderGroups[n].colliders[r],a=i.shape.calculateCollision(i.colliderMatrix,e,this.settings.hitRadius,gh);a<0&&(e.addScaledVector(gh,-a),e.sub(rg).normalize(),(t=this.limit)==null||t.calculateLimit(e),e.multiplyScalar(this._worldSpaceBoneLength).add(rg))}}_calcWorldSpaceBoneLength(){gh.setFromMatrixPosition(this.bone.matrixWorld),this.child?_h.setFromMatrixPosition(this.child.matrixWorld):(_h.copy(this._initialLocalChildPosition),_h.applyMatrix4(this.bone.matrixWorld)),this._worldSpaceBoneLength=gh.sub(_h).length()}_getMatrixCenterToWorld(){return this._center?this._center.matrixWorld:hh}_getMatrixWorldToCenter(){return this._center?this._center.userData.inverseCacheProxy.inverse:hh}};function og(e,t){let n=[],r=e;for(;r!==null;)n.unshift(r),r=r.parent;n.forEach(e=>{t(e)})}function sg(e,t){e.children.forEach(e=>{t(e)||sg(e,t)})}function cg(e){let t=/* @__PURE__ */ new Map;for(let n of e){let r=n;do{let n=(t.get(r)??0)+1;if(n===e.size)return r;t.set(r,n),r=r.parent}while(r!==null)}return null}var lg=class{constructor(){this._joints=/* @__PURE__ */ new Set,this._sortedJoints=[],this._hasWarnedCircularDependency=!1,this._ancestors=[],this._objectSpringBonesMap=/* @__PURE__ */ new Map,this._isSortedJointsDirty=!1,this._relevantChildrenUpdated=this._relevantChildrenUpdated.bind(this)}get joints(){return this._joints}get springBones(){return console.warn(`VRMSpringBoneManager: springBones is deprecated. use joints instead.`),this._joints}get colliderGroups(){let e=/* @__PURE__ */ new Set;return this._joints.forEach(t=>{t.colliderGroups.forEach(t=>{e.add(t)})}),Array.from(e)}get colliders(){let e=/* @__PURE__ */ new Set;return this.colliderGroups.forEach(t=>{t.colliders.forEach(t=>{e.add(t)})}),Array.from(e)}addJoint(e){this._joints.add(e);let t=this._objectSpringBonesMap.get(e.bone);t??(t=/* @__PURE__ */ new Set,this._objectSpringBonesMap.set(e.bone,t)),t.add(e),this._isSortedJointsDirty=!0}addSpringBone(e){console.warn(`VRMSpringBoneManager: addSpringBone() is deprecated. use addJoint() instead.`),this.addJoint(e)}deleteJoint(e){this._joints.delete(e),this._objectSpringBonesMap.get(e.bone).delete(e),this._isSortedJointsDirty=!0}deleteSpringBone(e){console.warn(`VRMSpringBoneManager: deleteSpringBone() is deprecated. use deleteJoint() instead.`),this.deleteJoint(e)}setInitState(){this._sortJoints();for(let e=0;e<this._sortedJoints.length;e++){let t=this._sortedJoints[e];t.bone.updateMatrix(),t.bone.updateWorldMatrix(!1,!1),t.setInitState()}}reset(){this._sortJoints();for(let e=0;e<this._sortedJoints.length;e++){let t=this._sortedJoints[e];t.bone.updateMatrix(),t.bone.updateWorldMatrix(!1,!1),t.reset()}}update(e){this._sortJoints();for(let e=0;e<this._ancestors.length;e++)this._ancestors[e].updateWorldMatrix(e===0,!1);for(let t=0;t<this._sortedJoints.length;t++){let n=this._sortedJoints[t];n.bone.updateMatrix(),n.bone.updateWorldMatrix(!1,!1),n.update(e),sg(n.bone,this._relevantChildrenUpdated)}}_sortJoints(){if(!this._isSortedJointsDirty)return;let e=[],t=/* @__PURE__ */ new Set,n=/* @__PURE__ */ new Set,r=/* @__PURE__ */ new Set;for(let i of this._joints)this._insertJointSort(i,t,n,e,r);this._sortedJoints=e;let i=cg(r);this._ancestors=[],i&&(this._ancestors.push(i),sg(i,e=>(this._objectSpringBonesMap.get(e)?.size??0)>0||(this._ancestors.push(e),!1))),this._isSortedJointsDirty=!1}_insertJointSort(e,t,n,r,i){if(n.has(e))return;if(t.has(e)){this._hasWarnedCircularDependency||=(console.warn(`VRMSpringBoneManager: Circular dependency detected`),!0);return}t.add(e);let a=e.dependencies;for(let e of a){let a=!1,o=null;og(e,e=>{let s=this._objectSpringBonesMap.get(e);if(s)for(let e of s)a=!0,this._insertJointSort(e,t,n,r,i);else a||(o=e)}),o&&i.add(o)}r.push(e),n.add(e)}_relevantChildrenUpdated(e){return(this._objectSpringBonesMap.get(e)?.size??0)>0||(e.updateWorldMatrix(!1,!1),!1)}},ug=`VRMC_springBone_extended_collider`,dg=`VRMC_springBone_limit`,fg=/* @__PURE__ */ new Set([`1.0`,`1.0-beta`]),pg=/* @__PURE__ */ new Set([`1.0`]),mg=/* @__PURE__ */ new Set([`1.0`,`1.0-draft`]),hg=class e{get name(){return e.EXTENSION_NAME}constructor(e,t){this.parser=e,this.jointHelperRoot=t?.jointHelperRoot,this.colliderHelperRoot=t?.colliderHelperRoot,this.limitHelperRoot=t?.limitHelperRoot,this.useExtendedColliders=t?.useExtendedColliders??!0,this.useLimits=t?.useLimits??!0}afterRoot(e){return ap(this,null,function*(){e.userData.vrmSpringBoneManager=yield this._import(e)})}_import(e){return ap(this,null,function*(){return(yield this._v1Import(e))??(yield this._v0Import(e))??null})}_v1Import(t){return ap(this,null,function*(){var n;let r=t.parser.json;if(r.extensionsUsed?.indexOf(e.EXTENSION_NAME)===-1)return null;let i=new lg,a=yield t.parser.getDependencies(`node`),o=r.extensions?.[e.EXTENSION_NAME];if(!o)return null;let s=o.specVersion;if(!fg.has(s))return console.warn(`VRMSpringBoneLoaderPlugin: Unknown ${e.EXTENSION_NAME} specVersion "${s}"`),null;let c=o.colliders?.map((t,n)=>{let r=a[t.node];if(r==null)return console.warn(`VRMSpringBoneLoaderPlugin: The collider #${n} attempted to reference a node #${t.node} but not found. Skipping the collider`),null;let i=t.shape,o=t.extensions?.[ug];if(this.useExtendedColliders&&o!=null){let t=o.specVersion;if(!pg.has(t))console.warn(`VRMSpringBoneLoaderPlugin: Unknown ${ug} specVersion "${t}". Fallbacking to the ${e.EXTENSION_NAME} definition`);else{let e=o.shape;if(e.sphere)return this._importSphereCollider(r,{offset:new U().fromArray(e.sphere.offset??[0,0,0]),radius:e.sphere.radius??0,inside:e.sphere.inside??!1});if(e.capsule)return this._importCapsuleCollider(r,{offset:new U().fromArray(e.capsule.offset??[0,0,0]),radius:e.capsule.radius??0,tail:new U().fromArray(e.capsule.tail??[0,0,0]),inside:e.capsule.inside??!1});if(e.plane)return this._importPlaneCollider(r,{offset:new U().fromArray(e.plane.offset??[0,0,0]),normal:new U().fromArray(e.plane.normal??[0,0,1])})}}if(i.sphere)return this._importSphereCollider(r,{offset:new U().fromArray(i.sphere.offset??[0,0,0]),radius:i.sphere.radius??0,inside:!1});if(i.capsule)return this._importCapsuleCollider(r,{offset:new U().fromArray(i.capsule.offset??[0,0,0]),radius:i.capsule.radius??0,tail:new U().fromArray(i.capsule.tail??[0,0,0]),inside:!1});console.warn(`VRMSpringBoneLoaderPlugin: The collider #${n} has no valid shape. Skipping the collider`)}),l=o.colliderGroups?.map((e,t)=>({colliders:(e.colliders??[]).map(e=>c?.[e]??(console.warn(`VRMSpringBoneLoaderPlugin: The collider group #${t} attempted to reference a collider #${e} but not found. Skipping the collider`),null)).filter(e=>e!=null),name:e.name}));return(n=o.springs)==null||n.forEach((e,t)=>{let n=e.joints;if(n==null){console.warn(`VRMSpringBoneLoaderPlugin: The spring #${t} has no joints. Skipping the spring`);return}let r=e.colliderGroups?.map(e=>l?.[e]??(console.warn(`VRMSpringBoneLoaderPlugin: The spring #${t} attempted to reference a collider group #${e} but not found. Skipping the collider group`),null)).filter(e=>e!=null),o=e.center==null?void 0:a[e.center],s;n.forEach(e=>{if(s){let t=s.node,n=a[t],c=e.node,l=a[c],u={hitRadius:s.hitRadius,dragForce:s.dragForce,gravityPower:s.gravityPower,stiffness:s.stiffness,gravityDir:s.gravityDir==null?void 0:new U().fromArray(s.gravityDir)},d=this._importJoint(n,l,u,r);o&&(d.center=o);let f=this._tryImportLimitFromSchema(d,s);f&&(d.limit=f),i.addJoint(d)}s=e})}),i.setInitState(),i})}_v0Import(e){return ap(this,null,function*(){let t=e.parser.json;if(t.extensionsUsed?.indexOf(`VRM`)===-1)return null;let n=t.extensions?.VRM?.secondaryAnimation;if(!n)return null;let r=n?.boneGroups;if(!r)return null;let i=new lg,a=yield e.parser.getDependencies(`node`),o=n.colliderGroups?.map((e,t)=>{let n=a[e.node];return n==null?(console.warn(`VRMSpringBoneLoaderPlugin: The collider group #${t} attempted to reference a node #${e.node} but not found. Skipping the collider group`),null):{colliders:(e.colliders??[]).map((e,t)=>{let r=new U(0,0,0);return e.offset&&r.set(e.offset.x??0,e.offset.y??0,e.offset.z?-e.offset.z:0),this._importSphereCollider(n,{offset:r,radius:e.radius??0,inside:!1})})}});return r?.forEach((e,t)=>{let n=e.bones;n&&n.forEach(n=>{let r=a[n];if(r==null){console.warn(`VRMSpringBoneLoaderPlugin: The spring bone group #${t} attempted to reference a node #${n} but not found. Skipping the node`);return}let s=new U;e.gravityDir?s.set(e.gravityDir.x??0,e.gravityDir.y??0,e.gravityDir.z??0):s.set(0,-1,0);let c=e.center==null?void 0:a[e.center],l={hitRadius:e.hitRadius,dragForce:e.dragForce,gravityPower:e.gravityPower,stiffness:e.stiffiness,gravityDir:s},u=e.colliderGroups?.map(e=>o?.[e]??(console.warn(`VRMSpringBoneLoaderPlugin: The spring #${t} attempted to reference a collider group #${e} but not found. Skipping the collider group`),null)).filter(e=>e!=null);r.traverse(e=>{let t=e.children[0]??null,n=this._importJoint(e,t,l,u);c&&(n.center=c),i.addJoint(n)})})}),e.scene.updateMatrixWorld(),i.setInitState(),i})}_importJoint(e,t,n,r){let i=new ag(e,t,n,r);if(this.jointHelperRoot){let e=new am(i);this.jointHelperRoot.add(e),e.renderOrder=this.jointHelperRoot.renderOrder}return i}_importSphereCollider(e,t){let n=new sh(new mp(t));if(e.add(n),this.colliderHelperRoot){let e=new nm(n);this.colliderHelperRoot.add(e),e.renderOrder=this.colliderHelperRoot.renderOrder}return n}_importCapsuleCollider(e,t){let n=new sh(new lp(t));if(e.add(n),this.colliderHelperRoot){let e=new nm(n);this.colliderHelperRoot.add(e),e.renderOrder=this.colliderHelperRoot.renderOrder}return n}_importPlaneCollider(e,t){let n=new sh(new fp(t));if(e.add(n),this.colliderHelperRoot){let e=new nm(n);this.colliderHelperRoot.add(e),e.renderOrder=this.colliderHelperRoot.renderOrder}return n}_importLimitCone(e,t){let n=new fm(t);if(this.limitHelperRoot){let t=new oh(n,e);this.limitHelperRoot.add(t),t.renderOrder=this.limitHelperRoot.renderOrder}return n}_importLimitHinge(e,t){let n=new gm(t);if(this.limitHelperRoot){let t=new oh(n,e);this.limitHelperRoot.add(t),t.renderOrder=this.limitHelperRoot.renderOrder}return n}_importLimitSpherical(e,t){let n=new nh(t);if(this.limitHelperRoot){let t=new oh(n,e);this.limitHelperRoot.add(t),t.renderOrder=this.limitHelperRoot.renderOrder}return n}_tryImportLimitFromSchema(e,t){if(!this.useLimits)return;let n=t.extensions?.[dg];if(n!=null){let t=n.specVersion;if(!mg.has(t))console.warn(`VRMSpringBoneLoaderPlugin: Unknown ${dg} specVersion "${t}". Ignoring the limit`);else{t===`1.0-draft`&&console.warn(`VRMSpringBoneLoaderPlugin: Using a draft spec version of ${dg}: 1.0-draft. Some behaviors may be different. Consider updating the model file.`);let r=n.limit;if(r.cone)return this._importLimitCone(e,{angle:r.cone.angle,rotation:new I().fromArray(r.cone.rotation??[0,0,0,1])});if(r.hinge)return this._importLimitHinge(e,{angle:r.hinge.angle,rotation:new I().fromArray(r.hinge.rotation??[0,0,0,1])});if(r.spherical)return this._importLimitSpherical(e,{pitch:r.spherical.pitch,yaw:r.spherical.yaw,rotation:new I().fromArray(r.spherical.rotation??[0,0,0,1])});console.warn(`VRMSpringBoneLoaderPlugin: Unknown limit type. Ignoring the limit`)}}}};hg.EXTENSION_NAME=`VRMC_springBone`;var gg=hg,_g=class{get name(){return`VRMLoaderPlugin`}constructor(e,t){this.parser=e;let n=t?.helperRoot,r=t?.autoUpdateHumanBones;this.expressionPlugin=t?.expressionPlugin??new ro(e),this.firstPersonPlugin=t?.firstPersonPlugin??new so(e),this.humanoidPlugin=t?.humanoidPlugin??new ls(e,{helperRoot:n,autoUpdateHumanBones:r}),this.lookAtPlugin=t?.lookAtPlugin??new ll(e,{helperRoot:n}),this.metaPlugin=t?.metaPlugin??new fl(e),this.mtoonMaterialPlugin=t?.mtoonMaterialPlugin??new mu(e),this.materialsHDREmissiveMultiplierPlugin=t?.materialsHDREmissiveMultiplierPlugin??new _u(e),this.materialsV0CompatPlugin=t?.materialsV0CompatPlugin??new dd(e),this.springBonePlugin=t?.springBonePlugin??new gg(e,{colliderHelperRoot:n,jointHelperRoot:n}),this.nodeConstraintPlugin=t?.nodeConstraintPlugin??new ip(e,{helperRoot:n})}beforeRoot(){return na(this,null,function*(){yield this.materialsV0CompatPlugin.beforeRoot(),yield this.mtoonMaterialPlugin.beforeRoot()})}loadMesh(e){return na(this,null,function*(){return yield this.mtoonMaterialPlugin.loadMesh(e)})}getMaterialType(e){return this.mtoonMaterialPlugin.getMaterialType(e)??null}extendMaterialParams(e,t){return na(this,null,function*(){yield this.materialsHDREmissiveMultiplierPlugin.extendMaterialParams(e,t),yield this.mtoonMaterialPlugin.extendMaterialParams(e,t)})}afterRoot(e){return na(this,null,function*(){yield this.metaPlugin.afterRoot(e),yield this.humanoidPlugin.afterRoot(e),yield this.expressionPlugin.afterRoot(e),yield this.lookAtPlugin.afterRoot(e),yield this.firstPersonPlugin.afterRoot(e),yield this.springBonePlugin.afterRoot(e),yield this.nodeConstraintPlugin.afterRoot(e),yield this.mtoonMaterialPlugin.afterRoot(e);let t=e.userData.vrmMeta,n=e.userData.vrmHumanoid;if(t&&n){let r=new ml({scene:e.scene,expressionManager:e.userData.vrmExpressionManager,firstPerson:e.userData.vrmFirstPerson,humanoid:n,lookAt:e.userData.vrmLookAt,meta:t,materials:e.userData.vrmMToonMaterials,springBoneManager:e.userData.vrmSpringBoneManager,nodeConstraintManager:e.userData.vrmNodeConstraintManager});e.userData.vrm=r}})}};function e_(e){let t=/* @__PURE__ */ new Set;return e.traverse(e=>{if(!e.isMesh)return;let n=e;t.add(n)}),t}function t_(e,t,n){if(t.size===1){let n=t.values().next().value;if(n.weight===1)return e[n.index]}let r=new Float32Array(e[0].count*3),i=0;if(n)i=1;else for(let e of t)i+=e.weight;for(let n of t){let t=e[n.index],a=n.weight/i;for(let e=0;e<t.count;e++)r[e*3+0]+=t.getX(e)*a,r[e*3+1]+=t.getY(e)*a,r[e*3+2]+=t.getZ(e)*a}return new z(r,3)}function n_(e,t,n){if(e.getComponent)return e.getComponent(t,n);{let r=e.array[t*e.itemSize+n];return e.normalized&&(r=H.denormalize(r,e.array)),r}}function r_(e,t,n,r){e.setComponent?e.setComponent(t,n,r):(e.normalized&&(r=H.normalize(r,e.array)),e.array[t*e.itemSize+n]=r)}function i_(e){let t=/* @__PURE__ */ new Set;return e.traverse(e=>{if(!e.isSkinnedMesh)return;let n=e;t.add(n)}),t}function a_(e,t){let n=/* @__PURE__ */ new Set;for(let r=0;r<e.count;r++)for(let i=0;i<e.itemSize;i++){let a=n_(e,r,i);n_(t,r,i)!==0&&n.add(a)}return n}function o_(e,t){let n=/* @__PURE__ */ new Map,r=e.skeleton,i=e.geometry,a=i.getAttribute(`skinIndex`),o=i.getAttribute(`skinWeight`),s=t.get(a)?.get(o);if(!s)throw Error(`Unreachable. attributeUsedIndexSetMap does not know the skin index attribute or the skin weight attribute.`);for(let e of s)n.set(r.bones[e],r.boneInverses[e]);return n}function s_(e,t){for(let[n,r]of e.entries()){let e=t.get(n);if(e!=null&&!l_(r,e))return!1}return!0}function c_(e,t,n){let r=/* @__PURE__ */ new Map;for(let e of t)r.set(e,r.size);let i=/* @__PURE__ */ new Map;for(let[e,t]of n.entries()){let n=r.get(t);i.set(n,e)}for(let t=0;t<e.count;t++)for(let n=0;n<e.itemSize;n++){let r=n_(e,t,n),a=i.get(r);r_(e,t,n,a)}e.needsUpdate=!0}function l_(e,t,n){if(n||=1e-4,e.elements.length!=t.elements.length)return!1;for(let r=0,i=e.elements.length;r<i;r++)if(Math.abs(e.elements[r]-t.elements[r])>n)return!1;return!0}var u_=class{constructor(){this._objectIndexMap=/* @__PURE__ */ new Map,this._index=0}get(e){return this._objectIndexMap.get(e)}getOrCreate(e){let t=this._objectIndexMap.get(e);return t??(t=this._index,this._objectIndexMap.set(e,t),this._index++),t}};function d_(e){let t=new L;t.name=e.name,t.setIndex(e.index);for(let[n,r]of Object.entries(e.attributes))t.setAttribute(n,r);for(let[n,r]of Object.entries(e.morphAttributes)){let e=n;t.morphAttributes[e]=r.concat()}t.morphTargetsRelative=e.morphTargetsRelative,t.groups=[];for(let n of e.groups)t.addGroup(n.start,n.count,n.materialIndex);return t.boundingSphere=e.boundingSphere?.clone()??null,t.boundingBox=e.boundingBox?.clone()??null,t.drawRange.start=e.drawRange.start,t.drawRange.count=e.drawRange.count,t.userData=e.userData,t}function f_(e){if(Object.values(e).forEach(e=>{e!=null&&e.isTexture&&e.dispose()}),e.isShaderMaterial){let t=e.uniforms;t&&Object.values(t).forEach(e=>{let t=e.value;t!=null&&t.isTexture&&t.dispose()})}e.dispose()}function p_(e){let t=e.geometry;t&&t.dispose();let n=e.skeleton;n&&n.dispose();let r=e.material;r&&(Array.isArray(r)?r.forEach(e=>f_(e)):r&&f_(r))}function m_(e,t){let n=e.position.count,r=Array(n),i=0,a=t.array;for(let e=0;e<a.length;e++){let t=a[e];r[t]||(r[t]=!0,i++)}return{isVertexUsed:r,vertexCount:n,verticesUsed:i}}function h_(e){let t=[],n=[],r=0;for(let i=0;i<e.length;i++)if(e[i]){let e=r++;t[i]=e,n[e]=i}return{originalIndexNewIndexMap:t,newIndexOriginalIndexMap:n}}function g_(e,t){t.name=e.name,t.morphTargetsRelative=e.morphTargetsRelative,e.groups.forEach(e=>{t.addGroup(e.start,e.count,e.materialIndex)}),t.boundingBox=e.boundingBox?.clone()??null,t.boundingSphere=e.boundingSphere?.clone()??null,t.setDrawRange(e.drawRange.start,e.drawRange.count),t.userData=e.userData}function __(e,t,n){let r=t.array,i=new r.constructor(r.length);for(let e=0;e<r.length;e++){let t=r[e];i[e]=n[t]}e.setIndex(new z(i,t.itemSize,t.normalized))}function e1(e,t,n){let r=new e.constructor(t.length*n),i=!0;for(let a=0;a<t.length;a++){let o=t[a]*n,s=a*n;for(let t=0;t<n;t++){let n=e[o+t];r[s+t]=n,i&&=n===0}}return[r,i]}function t1(e){let t=/* @__PURE__ */ new Map,n=[];for(let[r,i]of Object.entries(e))if(i.isInterleavedBufferAttribute){let e=i,n=e.data,a=t.get(n)??[];t.set(n,a),a.push([r,e])}else{let e=i;n.push([r,e])}return[t,n]}function n1(e,t,n){let[r,i]=t1(t);for(let[t,i]of r){let r=t.array,{stride:a}=t,[o,s]=e1(r,n,a),c=new ii(o,a);c.setUsage(t.usage);for(let[t,n]of i){let{itemSize:r,offset:i,normalized:a}=n,o=new ei(c,r,i,a);e.setAttribute(t,o)}}for(let[t,r]of i){let i=r.array,{itemSize:a,normalized:o}=r,[s,c]=e1(i,n,a);e.setAttribute(t,new z(s,a,o))}}function r1(e){let t=/* @__PURE__ */ new Map,n=[];for(let[r,i]of Object.entries(e)){let e=r;for(let r=0;r<i.length;r++){let a=i[r];if(a.isInterleavedBufferAttribute){let n=a,i=n.data,o=t.get(i)??[];t.set(i,o),o.push([e,r,n])}else{let t=a;n.push([e,r,t])}}}return[t,n]}function i1(e,t,n){let r=!0,[i,a]=r1(t),o={};for(let[e,t]of i){let i=e.array,{stride:a}=e,[s,c]=e1(i,n,a);r&&=c;let l=new ii(s,a);l.setUsage(e.usage);for(let[e,n,r]of t){let{itemSize:t,offset:i,normalized:a}=r,s=new ei(l,t,i,a);o[e]??(o[e]=[]),o[e][n]=s}}for(let[e,t,i]of a){let a=i,s=a.array,{itemSize:c,normalized:l}=a,[u,d]=e1(s,n,c);r&&=d,o[e]??(o[e]=[]),o[e][t]=new z(u,c,l)}e.morphAttributes=r?{}:o}var a1=class{constructor(){}};a1.combineMorphs=function(e){let t=e_(e.scene),n=/* @__PURE__ */ new Map,r=e.expressionManager?.expressionMap;if(r!=null)for(let[e,t]of Object.entries(r)){let r=/* @__PURE__ */ new Set;for(let i of t.binds)if(i instanceof ha){if(i.weight!==0)for(let t of i.primitives){let r=n.get(t);r??(r=/* @__PURE__ */ new Map,n.set(t,r));let a=r.get(e);a??(a=/* @__PURE__ */ new Set,r.set(e,a)),a.add(i)}r.add(i)}for(let e of r)t.deleteBind(e)}for(let e of t){let t=n.get(e);if(t==null)continue;let i=e.geometry.morphAttributes;e.geometry.morphAttributes={};let a=e.geometry.clone();e.geometry=a;let o=a.morphTargetsRelative,s=i.position!=null,c=i.normal!=null,l={},u={},d=[];if(s||c){s&&(l.position=[]),c&&(l.normal=[]);let n=0;for(let[a,f]of t)s&&(l.position[n]=t_(i.position,f,o)),c&&(l.normal[n]=t_(i.normal,f,o)),r?.[a].addBind(new ha({index:n,weight:1,primitives:[e]})),u[a]=n,d.push(0),n++}a.morphAttributes=l,e.morphTargetDictionary=u,e.morphTargetInfluences=d}},a1.combineSkeletons=function(e){let t=i_(e),n=/* @__PURE__ */ new Set;for(let e of t)n.has(e.geometry)&&(e.geometry=d_(e.geometry)),n.add(e.geometry);let r=/* @__PURE__ */ new Map;for(let e of n){let t=e.getAttribute(`skinIndex`),n=r.get(t)??/* @__PURE__ */ new Map;r.set(t,n);let i=e.getAttribute(`skinWeight`),a=a_(t,i);n.set(i,a)}let i=/* @__PURE__ */ new Map;for(let e of t){let t=o_(e,r);i.set(e,t)}let a=[];for(let[e,t]of i){let n=!1;for(let r of a)if(s_(t,r.boneInverseMap)){n=!0,r.meshes.add(e);for(let[e,n]of t)r.boneInverseMap.set(e,n);break}n||a.push({boneInverseMap:t,meshes:/* @__PURE__ */ new Set([e])})}let o=/* @__PURE__ */ new Map,s=new u_,c=new u_,l=new u_;for(let e of a){let{boneInverseMap:t,meshes:n}=e,r=Array.from(t.keys()),i=Array.from(t.values()),a=new ln(r,i),u=c.getOrCreate(a);for(let e of n){let t=e.geometry.getAttribute(`skinIndex`),n=s.getOrCreate(t),i=e.skeleton.bones,a=`${n};${u};${i.map(e=>l.getOrCreate(e)).join(`,`)}`,c=o.get(a);c??(c=t.clone(),c_(c,i,r),o.set(a,c)),e.geometry.setAttribute(`skinIndex`,c)}for(let e of n)e.bind(a,new P)}},a1.deepDispose=function(e){e.traverse(p_)},a1.removeUnnecessaryJoints=function(e,t){console.warn(`VRMUtils.removeUnnecessaryJoints: removeUnnecessaryJoints is deprecated. Use combineSkeletons instead. combineSkeletons contributes more to the performance improvement. This function will be removed in the next major version.`);let n=t?.experimentalSameBoneCounts??!1,r=[];e.traverse(e=>{e.type===`SkinnedMesh`&&r.push(e)});let i=/* @__PURE__ */ new Map,a=0;for(let e of r){let t=e.geometry.getAttribute(`skinIndex`);if(i.has(t))continue;let n=/* @__PURE__ */ new Map,r=/* @__PURE__ */ new Map;for(let e=0;e<t.count;e++)for(let i=0;i<t.itemSize;i++){let a=n_(t,e,i),o=n.get(a);o??(o=n.size,n.set(a,o),r.set(o,a)),r_(t,e,i,o)}t.needsUpdate=!0,i.set(t,r),a=Math.max(a,n.size)}for(let e of r){let t=e.geometry.getAttribute(`skinIndex`),r=i.get(t),o=[],s=[],c=n?a:r.size;for(let t=0;t<c;t++){let n=r.get(t)??0;o.push(e.skeleton.bones[n]),s.push(e.skeleton.boneInverses[n])}let l=new ln(o,s);e.bind(l,new P)}},a1.removeUnnecessaryVertices=function(e){let t=/* @__PURE__ */ new Map;e.traverse(e=>{if(!e.isMesh)return;let n=e,r=n.geometry,i=r.index;if(i==null)return;let a=t.get(r);if(a!=null){n.geometry=a;return}let{isVertexUsed:o,vertexCount:s,verticesUsed:c}=m_(r.attributes,i);if(c===s)return;let{originalIndexNewIndexMap:l,newIndexOriginalIndexMap:u}=h_(o),d=new L;g_(r,d),t.set(r,d),__(d,i,l),n1(d,r.attributes,u),i1(d,r.morphAttributes,u),n.geometry=d}),Array.from(t.keys()).forEach(e=>{e.dispose()})},a1.rotateVRM0=function(e){e.meta?.metaVersion===`0`&&(e.scene.rotation.y=Math.PI)};var o1={panels:[[`Key`,[-1.1,2.46,1.64],[0,1.34,.24],1.1,1.49,10.65],[`Fill`,[1.16,1.67,2.02],[0,1.27,.3],1.45,1.65,4.45],[`RimRight`,[1.27,1.42,-.62],[0,1.33,.04],.21,2.07,5.2],[`RimLeft`,[-1.23,1.42,-.62],[0,1.32,.04],.24,2.1,5.45]],lo:[-.94,.045,-.65],hi:[.94,2.205,1.75],size:[3,5,5],sh:[[.467618,.03548,-.2501,-.037026,.018897,-.050995,-.005345,-.013622,.012232],[.457636,-881e-6,-.218703,-.046176,.002985,-.047108,-.003506,-.015207,.010155],[.440919,-.03313,-.216451,-.042127,-.014662,-.049109,413e-6,-.013705,.011398],[.367874,.083072,-.17072,-.022075,-.020464,-.079078,.010725,-.024912,.028015],[.396278,-.002683,-.186239,-.020482,.007577,-.077458,-.004228,-.026907,.028715],[.36095,-.079831,-.15454,-.029931,.025755,-.072567,-.016742,-.024388,.025723],[.329847,.084928,-.121097,-.041103,-.027144,-.06338,.014641,-.027132,.031334],[.355502,272e-6,-.136127,-.036481,.00637,-.067324,-.004295,-.03261,.036725],[.329044,-.081727,-.110831,-.045074,.034697,-.059372,-.020503,-.027089,.029922],[.309729,.079933,-.080022,-.051579,-.022504,-.037998,.014342,-.026153,.032451],[.332242,.001673,-.086905,-.047813,.006105,-.039517,-.002811,-.032757,.038831],[.311184,-.075779,-.072824,-.055064,.029366,-.033169,-.019479,-.026206,.031264],[.302577,.074533,-.040583,-.053653,-.01446,-.008287,.013939,-.023804,.031562],[.323375,.001959,-.040138,-.049574,.004154,-.00641,-.001699,-.029637,.037871],[.304465,-.067476,-.035577,-.055233,.022558,-.004276,-.017467,-.023481,.030701],[.485095,.0404,-.284615,-.048439,.02037,-.037131,-.010753,-.017738,.010661],[.499197,-.002213,-.281184,-.044779,.00261,-.043123,-.003149,-.017222,.010849],[.456928,-.039618,-.252935,-.04909,-.016894,-.038072,.004762,-.017564,.010482],[.382567,.094591,-.220134,-.03286,-.022202,-.056316,-.003927,-.02739,.034491],[.416234,-.004164,-.23885,-.029171,.007698,-.064407,-.002038,-.027087,.035841],[.374278,-.09623,-.201661,-.033557,.028667,-.057518,-.002768,-.027477,.031797],[.329967,.098541,-.154153,-.043613,-.032727,-.051896,-.002272,-.028891,.040119],[.360916,-.00135,-.172566,-.044027,.006985,-.057333,-.003089,-.032001,.046578],[.327359,-.097784,-.143073,-.046452,.04111,-.050478,-.003787,-.028786,.038714],[.302675,.094318,-.097343,-.05443,-.025361,-.033344,-.002922,-.027256,.040701],[.329754,.001293,-.105646,-.054193,.006593,-.034695,-.003706,-.031636,.049184],[.30269,-.091109,-.088564,-.055107,.034457,-.029945,-.002368,-.027829,.040287],[.292408,.088372,-.044475,-.057658,-.013868,-.011265,-.002484,-.023865,.039711],[.320049,.002934,-.040635,-.057335,.006024,-.006664,-.002094,-.028402,.048047],[.295828,-.082896,-.036449,-.058164,.025543,-.00582,-.001479,-.024694,.039409],[.490573,.038888,-.304119,-.038293,.017794,-.034473,-.020025,-.01594,.009911],[.529082,-.002347,-.330288,-.041958,.001785,-.041072,-.002949,-.015961,.011281],[.473517,-.041024,-.285971,-.038336,-.015535,-.037673,.013702,-.016131,.01013],[.388549,.096031,-.247715,-.042288,-.026464,-.040901,-.022445,-.022892,.036428],[.426359,-.002861,-.277758,-.044932,.005397,-.051701,-737e-6,-.023538,.040718],[.382508,-.098076,-.236525,-.039949,.032863,-.049663,.015096,-.023546,.035812],[.327981,.099012,-.176778,-.054523,-.036736,-.0343,-.026155,-.023965,.043766],[.358899,-.001711,-.199285,-.061297,.006446,-.040655,-.00295,-.026514,.052245],[.324615,-.100693,-.166766,-.055056,.046205,-.037055,.01811,-.023795,.044264],[.294375,.092171,-.112436,-.062925,-.026651,-.024151,-.027708,-.02279,.044115],[.321684,561e-6,-.121056,-.071126,.008073,-.024733,-.003256,-.026487,.054361],[.293665,-.09252,-.101661,-.064802,.039059,-.021631,.019661,-.022931,.045566],[.281409,.08842,-.054762,-.069991,-.010927,-.015001,-.025572,-.020137,.042296],[.310901,.003005,-.047428,-.076434,.00809,-.010047,-.001878,-.024362,.053043],[.28453,-.083923,-.041286,-.069088,.026186,-.007837,.02043,-.020328,.043932],[.495425,.030605,-.31947,-.041556,.009728,-.029667,-.027224,-.010596,.009188],[.546707,-193e-6,-.363834,-.047991,489e-6,-.037602,-.002523,-.01076,.010937],[.509415,-.033109,-.33661,-.037866,-.010021,-.03508,.020203,-.010421,.010744],[.382931,.081821,-.256177,-.067081,-.032072,-.015132,-.040244,-.012034,.036048],[.421218,-379e-6,-.296155,-.077797,386e-6,-.025196,-.001084,-.013997,.043225],[.382698,-.088153,-.26008,-.066905,.038725,-.024754,.030086,-.011886,.039995],[.317905,.081762,-.182672,-.076597,-.038738,-.006337,-.047542,-.013752,.042318],[.34527,-.001685,-.207732,-.092726,.005305,-.010549,-.002984,-.017611,.052454],[.315743,-.087493,-.177322,-.079911,.049246,-.009253,.037849,-.013306,.045057],[.282159,.075086,-.121576,-.080316,-.02555,-.005793,-.049042,-.014698,.041311],[.304947,29e-6,-.129434,-.098032,.009132,-.005835,-.004063,-.019351,.052297],[.282152,-.078165,-.10968,-.085686,.040366,-.004228,.039688,-.014285,.044075],[.265438,.073508,-.069641,-.085525,-.009214,-.007874,-.046945,-.014953,.037677],[.290461,.004138,-.059775,-.10181,.011628,-.00716,-.00333,-.019336,.049338],[.269745,-.068866,-.051749,-.08874,.026999,-.00386,.039313,-.013772,.041333],[.447174,.018299,-.278735,-.05708,.001093,-.025309,-.027307,-.004291,.007092],[.508914,.002135,-.342814,-.065734,-.002022,-.03276,-.002946,-.005481,.009319],[.484517,-.027844,-.324661,-.064961,-.002212,-.026346,.019032,-.004768,.00998],[.349212,.059046,-.223479,-.108146,-.03526,.02074,-.048268,-.003282,.029226],[.383291,-127e-6,-.270383,-.128483,-.002756,.018955,-.005058,-.006859,.038537],[.350206,-.072982,-.23204,-.120754,.045316,.02613,.037332,-.004485,.034884],[.294321,.055355,-.164554,-.108409,-.035293,.027749,-.056863,-.005451,.034006],[.313948,-.003034,-.190329,-.132371,.004258,.030283,-.005342,-.011371,.044318],[.290501,-.067505,-.159186,-.117677,.048656,.029295,.046265,-.00664,.03711],[.262067,.049589,-.116442,-.103801,-.023392,.022402,-.057981,-.007801,.032993],[.276155,-.001293,-.124146,-.126614,.00925,.023648,-.005596,-.013699,.042696],[.25981,-.057051,-.105234,-.112564,.039081,.021342,.047879,-.008443,.035477],[.24394,.050017,-.078439,-.102106,-.008511,.014085,-.056396,-.010256,.028888],[.258832,.002294,-.070652,-.123799,.012231,.011694,-.006025,-.015588,.038232],[.246918,-.048634,-.060327,-.109311,.027468,.011169,.04422,-.009403,.031966]],width:256,peak:1,env:`7O3s7erv7Ors7Ozt7O3r6+vq6+rr7O3q6uns7Orv6Onr7u3t6+vq6uvv7Ovr6+zt6uzr7Ozs7u7s7O3q6+zs6+ru7O7r6+zv7urt7uzr7e3p7Onq6+3s6u7v6urt7Orr6+ns7O7s7u7r7eru7Ozt7ezt6urp7O3q7u3r6+7r7Onr6+vs6+vq8O3o6u7v7Ozv7Ovt7e/q6uvs6+7s7ezt6Ors6+zq6vDt6+3s7+3s7enp6+zs6+3u6+vt6e3p7uzr7Ojt7evt6e7s6Ovu7+/v7u/r7+zq6u/q7/Dq7Ozr6+3s7Ozt7Ozr7uvs7+vs7evt6ers6+zr6ezt7Ovs7e7u7e3s6+zt6+zt6+vs6+vv7+zr7Orq7O7t6e3r6+rs7O3r6+3s6eru7Ozo6+3p7Ozr7+js6+vt6+7t6urq6e3p7Orr5+rt6+nt7evr6+vt7uvr6ert6Ovp6+7q7evp7Ozs7eft7Ovr6uzo6uvs7Ors7Orq6+rr6u3r7e3s7vHr7evs6u3q7e3u6+3s6+3t6uvu7ezs7O7s7erq6+3r6+3s7e3v6+rr6+7u8ezu7+js7Ozu7Ozr7O/s7u3q7evu6+nu8Ozt8Oru7PDu7+zs7Ozq6+7q6+vs8uzq6uvp7e3u6+zr7Ozu7u3u7Ovt6u3u7u3t7Ort7+vt7e3t7err6u7w7Ort6+rp7O3q6+vs6evs7Ozs7ezu6+zr7ujq6+zp6+3p6+vr7O3p6ejr6uzr6Ono7err6Ovp6e3o6+zs7err6e7p6uvs7Ozq6+np6u7o7Ozq6enu6+no6erp6urr5+rq6eno7Ors6Ovp6err6+vo7Ozs6ejs6+zt6ujr7Ovs7Ovt7Ozu7uvq6u/r7ezr6uzq6+/r7uzs6+vr6uzt6+zq6uzp7u3t7e/u6+7s6+zs7e7v7O/t7Ozu7evs6+3s7u/s7evt7PDr7vDt7Ozt7e7v7unt7u7v7e7t7+3t7+zt7u7t7O7v7O7u7+7t7enr7e3r7u7r7e/t7O7s7u/t7ero6+/q7Ozr7Ozp7Ors6+jr6e3s6Ovr6urq6urr7ezs6e/s6unr6O3r7urp6+jp6erp6Onq7Onr5+np6Ovr7Ont6O/s6ejp6unq6uvr6ezs6ujp6ujq7Ons6Onq6+rs6uzs6Ojq6+ro6ejp7Orp5urr6Orp7ebr6+/q6uzp7uno7uzq6+zr7Onr7ezu7u/s7uns7O7t7O3s7eru7+3t6u7r8Ovs7ezu7fDr7u/s7uvv6uzt7Ozv7u/s6+vt7+3v7+zu8Ovs7O/v7e3s7u7r7e/r7e7s7e7q7u3t7uzt7/Dw6+zv7O7q7O7t7evs7O7u7u3u7e/v7e/s6+3y7u3r7u7r7urr6+7u6+zv6+7s7ezs7urt6u3s6u3p6ezs6urt6+ro7Ovp6e3s6Ozq6erq6uzp7evo6urr7Onr7Onq6ubm6uvo6Obq6unp5+br5+nn6Ojp6efr5+rr6+no7Onq6Ofp6+vp5ufr6Onr5+rt6ufq6err6Onp6+rt6+zq6e3r7Ozq6u/q6urs6+vq7Ovq6u3t7e3t7Ozs6+zt6+7r7e3u7O3s7e3w7u3t7u3s7+7u8O3t7vDv7PDt7e/t8O7v7Ovv8u7r7u7t8fLt8/Hw7+7v7O3s7/Du7u3u8fDs7PHt7uzr7+/t7uzu7u3u7e3s7e/s7e3s7u/u7u7t7evu7ezu7Ozs7Ozr7+nt7uvs7Orq7PDt6+rt6uzs7u3p7Ovr6Ovr7Orr7Ozq6err6+fq6unr6unq7Ont5+fm6urq6urp6efp5+vo5urn6err7Ono6+Xr6erm6ufn5+rp6Obs6+nr6evp5+jr6ufr6erp6Onm6eXq6efr5uvo6Orq7Orv6uvq6ejq7Ovs7O7o7Ovu6+/q7uzu7ezs7Ort7ezs7u/t7O3w6+3r8O/r7O3v8Ozu8Ozw7+3w7PHu8vDu7u/v8Ozu7e/t8O3u8O7x7/Dx8O/t7e3x8O7v7/Hs7+zv7u7v7+/t7u7t8uzu7uzu7e/v8O7u7+3t7evr7u7u7u7u6+vs6u3t7Ovu7Ozt7O7r7u3t6+zt7ejq7O3r7e7s7Orq5+zn7Onq6uzo6+jp6enp7Ofp7Ofq6Ofl5+np5eTo6evn7Ojp5urn6+fo6enn5ujn5ubp7Obr5eno7uno5Onp6Onn6efo6Ofn7ejp6Obr6+Xr6unm6Orr6urn6ujo7Ovr6+rq6ejp6uvt7uns7ezq7ezq6urs7unr8evt6+vr7O7q7O7s7/Ls6+3t7e3s8e/u8PHt8O/w7+/w7uvw8O/u8ezv8PLu7u/w7u3x7/Dt8O/t7/Pu8e/t8fDt8O/u8O7w7+/v8O7x7+zv8u7t8O/w8O7v7u7t7e3s7uzv7u3t7+3r7fDv6ezs7+3q6+vs6+7r7O7t6Ovr6evr6Ons7Ono6Oro6+nq6ejq6evn5+jp6ejn6urn6enn5ufl5+3p5+no6eXo6Ofl5ejm5unn5evm5Ovn5uXm5+fl5ujo6efl6Orl6Obl5ebq5ujn6Ofm5ufo6Ozp6ejo7Ofr5ujn6ejn6ers6evq6evn6+ft6ent7Orr6urt7Ovw6+vs6+3v6Ovv7evv7evs6/Dr6+/x7u7s8u/u8e3y8O3w8fHu8fDu7+/w8fDy7/Hw8/Hz8e/z8u/x8e/v7/Lu8u7z7vDu8vDv8PHs8O3w8O/v7vLv8e/w8O/t7/Ht7fDt7O3t6+3s8e3u6+3v7uvt7u7t7O3t7O/q7uzq6+vp7Ozt7ufr6+np6+vo7erp6Ono6urp5+fq5enm6Ojm6Orn5uTn6ujp5+zl6ebn5+bo5ujl5+fk5ebn5uXl5+no5Obp5ufn6+Lm5ejn5ujo5ufn5unn6enn5efo6Ofo6ezq6Ofp6enn6enl6ejp5Ono6Ovs5+rp7ujq7unt6ero6urr6+7v7ezs6u3s7O7w7O/u7e3w7e7q7vLw8e7w7+7v7/Hs8vHv8O/w7fLt8PLu7u/z8fLv7vHz7+zw8u/x7/Hx8vHx8fHw7/Dz8u/u7fD07+7v8PLw8u3r7+7u7e/w7u7u7e7x7e7v7u3s7u3u7ezt7u7s7u3u7e/s7Ovr6+vr6uzs6evp6+zr7Ovq6ejp6uvn5ejq6uvo6urp6erp5+no5ejn6Ojo5ePn6eXn5+fl6Ojn5+nm5ujj4+Xo5ujn5ebp5eLo5OXl6OTj5ejn5ePn5uPm4+bm6ejo5Ojq6Ofo6Onm6OXl6ebo5+rs6+jo6evs6Orq6Oro6uzp7ezt7O7q7+7t6+zv7erv7uvv7+3t7u7v8e/u8O/y8O7x8e7w8O/x8PLv8/Lv8fD07fLt8fHw9PHw9PPx7/Lw8PPz8vDx8O/y8PLz8/Dv8vL08O/w7/Pw8fLx8e/x8e/y7/Dx7ezs7+vt8O3u7uzw8ezt6+vt7+zs7evr6uzu7O3t6+zr6urr7Ovp6eno6+jp6+rp6enm6+fp5ern5+jp6ufn5+Xn5urr5+jn5ejk6Obl5ejk5ebo5+Xk5Obj4eXj5Ofk6Ofo5ubk5OPk5+fn4eXl5ubl5+Pj6uXm5ubm6Obp5unl5+bi5eno5+jn5urm5ejo6efp6ujn6Ons6Ovr6urp7O3r6+nt7O/s6uzu7e3v8e7u7O/w8O7w7/Du8fDt7fDt7u/x7fDx8fHx9PPz8PDy8PHy8fLy9PTx8/Dw8vPy8fDy9PPy9PLw8fTu8vLu8/Pz8fLu8+/w8O7u8vDt9fHt8e/y8PDx8PLv7/Hs7O7v8Ozs7+/w6/Dr7Ovt7u3q7uvt7+zt6+3s6uvr5+jp6e3o5+Xt6Orp6Ofp6+jn6efk6ebn5ufo5eLp6ePm5Ojn5uXk6OPm5eXj5Obj4+Pl5OXm5uPk5+Lj4uPl4+Xn4+Xl5ubm5OXn5OTl5ubn5erm5+fr6Ofn5+Xl5efq5unn5ufp6eTp6Ojm5+Xq6Orq6urr6unr6evp6uzs7Orr6+ru7O3u8PDs7/Hx7fLw8O/x7/Lx8fHy8vHx8fDy8vLu8vTx9fH08/Hy8/Lx9fL18vTu9fDz8fLy8fXx9PLz8fLx8fLv9PLy8vPx8e/w8PHx7/Hv8O7w8O7s7fDv7O/v7u/u7+7r7u3r7e7t6urs7enu6urs6u3p6Ovq6ern6ujo5+fp6uvn6ujo5enm5eTo5ufn5ufq5uTn5OXo5ujh5ufl4+Hl4uXj5ubk5uPm4uTi5efo4+bi5uHi4+Pf4efh5uPm4uTm5OXi4ufk5uXp4uTk5OTk5enm5+bk5eXn6eXn5Ojr5efp6ujo6erp6Ofm6ert6+vq6Ovr8Ovs7Ovr7Ort7u/t7ezu6+3v7+7x7/Du8vHv8PLw8vHy8PLw9fHx8PH09PLy8vj09PPz8fTy8fHy8vDy8vLx9fHz9PHz8vT08PPy8O/v9PLz7/Hx8PLw8fHy7u/x8fDt8e7y8PDt8O3u7u/u7u7t7e7s7uzu6uzr7O3q6fDt6Ozr6ers6ero6ejq6ejq5urq5+Xo6OTo5uXo5Onl4+bk4+jm5Obn5uXj5+fh6OXo4+Pj5uXi4+Tk5ODk4uTi4+Ph4+Tk4+Dl5uLi4uTj5OXi5enl4Ofj5efi4+Tj6OTo5uTk5ebp5Obo5eXj5unn5+jo6Ofn6Orp6ent6urp6ert7urq7evt6urs7O3q7u3t7/Ls8PHt8fDw7vTw8PPy8/Dx8/L08vLx9PPx9PL09fD08/L09PLz9fX18PPz8PDz8fTy9fP28e/y8vPz8fPy8PH28u7x8O/y8e/y7+/v7/Hx7/Ht8O7u7+3s7+/x6+3s7O3t6+3t7+rq6uzu6+nq6Onn6+bs6evo6enl6Ojn4+fn6ubk5eXq5efn6+Tn5eTi5+Xj5eXn4uPi5+Xi5OLk4uPm4OPl5N/j4OLg4OHg5OLj5OHl4+Th4OPl4uLk4eTi4eLj4+Xg5OTj5OXk5eXk5ePm5ubk4+Lk5ePn5ufp5erp6Ovm6Obn5ebr6ejp6Ono6e7q6+vu6+zr7O/s7+3x6+/v7u7u8fHv7vLv8PDy8/Lz8vTx9PDz8vLx9fPx9fPy8fT09/T28/Tz8PXz8/X09PT19vH08fD08/Ly8/Pz9PTz9PTu8/Py8fHx8PLz8O7u7+3v8PHu7u3w7+3r7+7r7uzr6uzq7Ons6urq6Onq7Onn6Onq6+jo6ers6enp6Obm5ebo5unn6OXm5eXm4+Lk5uTk4+Xj5OTi5uLk4+Th5OPf5OHf4eXl4Obf4OLh5OLj3+bg4ODi4eHh4eLh39/i4uDj4uLj4eLf5Obo5OTj4+Pn5OTm6Ofl4+Xh5ejm5ebl5+bj6Onm6uTo6Ovn6ejo7ejs6+ju6+zt6+rt8evr7+/w8PHx7/Lv7/Lv7vL09vPz8PPz7/b19PT08/Ly9vLz8fPz+/T09fLz9/T19vT39fT28vT09vP08vbz9PT08vLv9PTv8fTw8vLw8u/w8O7w8+7t7+/w7O7v8O3u8O7u7+vs7uzs7unr7Ovq7ezr6evq7Onp6+vq6+rp6Ojo6Obm5+bo6Obk6OXp5ufl4+Xo5+nl4+Pk4OPi4uTg5OTg4+Hj3+Lh4ODj3+Di4+Lf3uDh4OLh393i5eXh4eDf3t/j4OHl4eHg4OHj5OHh4uPe4ePk4ebk4eXk5uXh5uXl5Obl5+Tl5+nm5eTn6ebn6enp6ezt6enr7ent7O/t7Ors8Ozu7u3y8e3v8PLy8O/y8e7x9PX09PP08vT19PXy8/T29vT19fX19PL39PP39vb39PT09/X08/L08vT08vLy8fXz9PH09fLw8fDx8/Dz8e/z8PHw8O3v7vHt7+/t7u/v6+3s7+/r7+7r6+vs6+rq6Orq6enp6Onq5+jp5+jm6OTk6Ofp6+Xl5uTm5OXn5ebk4+Tj4+Ti5uPl4uLi4uTf5OHg3uLf4t7e3+Hf4d7f3uHg4t3d3uDg3+Df4eDg4ODi3+Dj4OHi4eHg4uHm4uTi5ePk4OXh4ePl4+Hk4+Pj5+Xo4+jm5ujl4+jp6ujp5ufr6Obq6uns6+rr6+3u7Ozs7+zu7e3u8O3x8O/v8PDw8vD18fbz8fX08fX09fL08vf19fX19/b08/f38/f2+fb58/b19fX38vX18/L09PP09fPy8fPy8fjz8fLy8fLw8fHv8O/v7+/y8u3u8evu6/Dv7u7v7evr6u7t6ufp5uro7O3q6+ft6ujo6Ojo5+no6OXn5ubm6OXj4+Xj4+bj5OLg4+Lj5OLi4uPk4+Ln4+Dk4d7f3uHi4t7l4d7c3ODf3uLh4N7c3uDe4d/h3eDh3uDf4eHe4N3h39/f4uPe4eLi4+Hj4eTi5uDi4uPi4+Tl4uHj5OXm4uPn5OTn6+fm6eno6enp6Onq6+ns6urr7u3w6+7w7e/v7u/w8u/v8vPx7/P18vPz8fX19fTx8/Pz9/fz+fL19vX29fT19/b59fb19PT08/T09ff19fb09/H08vTz8fP09fPx7/Dv7vLx8PPy8/Lw8O/x7u/t7+7u7+3p8e7v7O3u6+zs6erp6+vr6ero6+nn6Ovm6efr6Ojq5+bp6uTn5+bp5ubl6Ofl5+Tl4+Lj4uDh4uLj4OLf3+Xi5N/i4+Hd3t7g4dvb39zj3t7f29zi393g49zf393e3+Pe3+Di4ODf3d/f3d3i4N7h4OLi49/i3+Lk4eLh4uPi4OLj4uHj5OLi4+Pj6Obn5eLm5eTo6enq6Orn6Ojp6+js6/Hr7Ozv7+7x8O/w8PLy8PH08/Xv8/Ly8/T09fb49fb19/b0+Pf38/n19ff39/P49ff49/b08/P09vT09PP19PT09Pb08/Xy9vLy9PHy8e/z8vPw8u7v7PDt8O7u7O/r7Ovp7+/u6evp7Ozr7Ozr6uro6Orr5ubn6uXo5+jo5+bm5+nq5uTk5+fm5ufk5uTm5eTk4eLm49/i4OTh4ODf3+Te3d7e29/d3t7e29ze3N3g29rg39zh3eLd3uDf3d7b2t/d4d7b3t/f3t7f4d7g4ODf4+Pf4N/d3+Dg5eHh4uPk3+Hk4+Hj5eLk4ebn5eTm5uXo5efo5ujp6err6erq6+vq6fDt7O7v7/Ht8fDy8fPx9PP29PX29fX29PX19PX39/b59/f2+ff29fb29vb59/T1+PT29PXz9fb19vXy9fT28fT09fPy8vPx8/Ly8fPx7/Dv7u7w7u7t7+/t6+vr7uvr7Ovp7uvq6evr6ejp6eno6eno6OXn5+fq6ejm6unn6Onk6Onm5ubl4+bh5ubm4uXk4eHj4ODk4t7e3+Hg5ODe3Nzf3d3d2d7d297h3dnZ293c3Nvd3uDc3t3g3dzc3tva3d3g39/e3t3c3N7f4OLh3OHg3t/f3uDf3t/e4uTg4eLf4eLh4uPf4uPj4+Lj5uXn6Ofn6Obo5+jp5unr7e3s7uzt8O3u8u3w8e/z8fPz8/X09PXz9vX29/T19vb19/f59PX29ff28/b39/X1+PT39fL19/b29vn29fX09fb09Pbz9fXy8fHw7/Py8vLv8PHu7/Hv7+zu7PHv6+vu6u3t7uzr7Orp6evs5ujo6ebn5ujo6+rm6unn5+bm5unn5enl5+Xl5efk6OTn4+Tk4eLi4eTq4uHi39/h3d3e3uDf3t3d2tvf2d3d2Nve3N3Z29rb2trY3tzc2tzf3t7c3Nzf4N3b4N3f4OPe2+Hc39/h3t7g3+Te4t3e39/c4eDg3t7i3uDh5uHk3+Hm4eDl5ePn5Obk4+Xp5Ojr6enq6Ovs7u7v7e/u8O3w7e717vPz9PL09vX19Pby9/Xz9/T49vf39vX19vX39vf29vb59vn29fn49/T38vb39Pb29Pb09vXy9PT38vPz8vHv8/Xx8fPw8PDv8PDv6u3t7enr6e3n6+rp7+nr6+rq6ujp6eno6ejn5efk5ubo6Onk5ebm6Ofn6Ojr5+Tm5Ofm5+Xl4uTj5eHh49/g4N/i5N/f3dza2t/f2+Dd2t3Z3Nja2trZ1tnZ2tja293Z2Nvb2d3c293e193g4NzZ3d/g3d7Z3N3d3N3g4tzb4N7c397e3+Df4d7e3+De4eHf4OPd4uPh4OPm4+Hl5ebn5+fm5+fq6+fu7Ojp7ezt7O7v8PTx8vTx9PPy9PLz8vT19vf29fT39/b49/T2+Pb09vj69/b4+fX29fXz9fT29fb29PX28/X29PT08vLz8/T38PLw8fXw9PHy8vHv8vDs7u7r7Oru7Ovu6Ozm6enn5+jn6Ovm6Ojl5Obl6ePk5uXn5ufk5ejo5+fn5eTn5+fm5OXn5+fl4OLk4t/l4+Lh39/j4N/g3d7b2drd29za2tjd2dfY19nb2NjZ2trZ2NnY19nY19va2drb3dvb3NvZ3djb3Nzb3tvc3t3e39/b397f3dvd3t7f4N/b4N7e4N3f4N7e3t7f4ODj4OLj4+Hi5+Xn5Obp6uno6urs6+vt7+/u8vDw8/Dx8vXz9PPz8/X59Pf39ff5+Pb39/j4+Pn69/f29vn2+Pb59vn19Pb19vX19PT29PX09PT09ff38/L18/Pz8fLx8fDx8e/x7u7v7e/q7O7r7e3s5unp7Orn6eno5+jm6Obq5OLk5Obm5eTl4ufk4+Lj5ebo5+Xl5+jm5Obm5OXm4+Tn4ePe4t7e4ODd4OHj3d7c2tva3djY2dbY19fW1NjY2NjU2NXV19bV1NbX2dba29ja1NfY3dfb3d3b3tjc3N3c3d3e4Nzb3dzd3eDg29vd4d3e3tvc3Nzd3d3f3eDh4t/h3+Ld4eDj5eLm5ubl5ujk6unq7O7t7e/u7+7x8fHx8/P18/Pz9vb29vb39Pn39fj59Pb29/b19vf5+Pj29fv49fj19vr19vf29Pb09vf19vH08/Tz8vXz8/Hy8PTy7+/w8O/v7PHw7+7r6+np6Ozo5urr5+no5ufj6Onj5ebi5eXk5OPi4uHk4uPi5uXl4t/k5Ojl5ubl5Ofj5Obm5eLj5OXg4Nzc4OHg4N3f29ja39vb19jb29bU3NXY0tXX1dXS09XV19fV1dfW09bV19ja19nY2dvZ29nc29vb2drd3t3d3tvd2t3c3N3g2t3c3dvc293b2dvb2tzd3N/d2trg3N3f3d7h49/n5OLk5ebu5+fn6urp6+zs7u3u8fDy8/P19PTz9vL39fP39vj3+fX3+fn19Pf3+fn39vr29fX19vb29PL19ff29PT29PX09PH18vL19PP09PLw7+/x8e/w8e/v7O3r6+/t7ert6Ojm6Ojq5ufm5ubo4+Pn4+Lk4+Hj4+Dn4uLg4uTi5OPh4+Pl4+Xl5+nk5eXk5+Tm5efl5+Ti3uLh4t/d4Nzd3t3Z3NzW2tbU09rS0dTX0tbS1tTW09PW0dLT1dfT1tXW1tbW1tXW2dXX2drZ3drd2Nza3NrY2t3b2t/e3dzc3djb3Nza2tja3NbZ2drb2dzZ2dvd3drb4t3e4t/i4OHl4+Xm5unq6Ovr6uvu7uzt7+/z8PHy8/P19PP09vX29fj49fr3+Pb3+/f29vb69/j59fb19vj19/j38/f29vfz9PT09/T19Pjw8/Dv8/Dx8vHw7+/v7+/v7vDt7O3t7Ofs6+bo5enp5ufm6OTk5+Tm5+Th4ODe4eDg3eLh397g4t/j5OPk4+bi4+bn5eTj5ebm5ufj4uTi4OLg4N/d3d7d2tra293Y2NbY2dXV1NPS09DP0NHU09HU0tTU0tHS1dbX1NfV0dLT19LU2Nbb1tna2dfc1dza2dvc3N3b29zb3Nve2dnZ19rc19jX2drV2dfU29jd2dnc3Nvd3N3e4eDh5eTg4uDm5ujp5unr7Ozu7u/u7vHz8/T08/X19PX29vf3+Pf4+Pr6+Pf1+Pj49/b29Pj2+/n19fj09vj09fX3+PT19fHz8/P08fL18PLv8vLv8e7t7u/w7O7t6uvt6Ojq6+fo6Onr5Obn5efj4+Hj4d/h4OHe2t7e4N7f39/d397c3+Hh5ODk5OLi5ebl4ubn5Obk5OLj4uDf4d7b3t3c29bc1tXa2NPV1dPU0dTR0NLR09HQ0NPSz9bSzNDN0M3S0dLP0dPSz9TT1dXX19XX19rb29zc2Nva19vZ29vY2tfa19nZ2dXZ1dXW2NXV1dfU1tXV1tnX2tfa3dzf3d7j4ePj4uTk5ejl5+zp6+zr8O/v8fLv8u/y9Pb09ff09vX3+Pbz+Pb4+vX1+Pb2+Pb49fX1+ff29fT09ff09vX09vT28vPy8fDw8fLy8PDx8PDv6/Du7uvq6uvp6+7q6+vp5ufn5+Tm5eTk5eTg4ODb4t7d3d7h2tzb3Nre3tvb3dvg3d3i4uDf4ePi4+Pl4+Lj5efl5eLk4uDf4d/f3dvd2drV2dfV1dbS0tLU0dLO08/Mz8/Kzc3Py8/N0M3OzNHOzs7M0dLQ1dHQ09TW09HV09bZ2tnY2drY3Njc19jX29fa1dbY1dTW0tbVz9PQ1NPU1NTa1NXT1dXZ2tfb2tzc3ODe3d7f4uPj5ufm6ujr6Ozt7O7w8PD08fP08/f38/j29/n1+ff4+Pn3+Pn19vj29/j2+Pn19fXy9vPz8/L08fHy8vPx8e7y8/Hy8O7y7vHv7u7s7O3t6evo7e3o7uvm5ubl5ePk5eLi4+Dh4OLe3N3e4Nzb3N3X2dna1dfW2dna2d3Z3dre4N3g4uDi5eXh5uTl5uLh4N/j3t7e3dja1dnX2NXS09PSz83OzdHQzMzQzM/MyszKyc3Ky8nLy8nOy8/NzdHOzs/Q0s7R1NHR0tXT1dXY19ra2d3c2tnY2djb19PV1tPV0tHU0NPR0NHR0M/OzdHS09LR1NTW1djU29zb3d3f4ODi4uPm6Ojn6+vv7e3v8fD09fH1+PX29fT4+Pj19fb3+PX1+Pf49Pbz9fbz9PP09PXy8fLx8fLy8O3y7vDy8u7u7PDw8O7u8PHw7uzt7evt6uns6ubm6efn5ubl5eTm4OXh4ODd3t7f2d/e2tvZ2drS19XY19LU1dPW1dbY2tjZ3Nnd3NvZ3+Li4uHi5uLl4uPg3tre3dra2tbV1dbR0M7Ozs3N0NLLzc7KycrNx8zLysvJx8vJy8bHy8fJyMrMys7MzMzQy9DO0M3S0tXY1NXX2dfb2NnW19jX1NXR19HOz9DOzszJz8/MzsvL0tLL0tLO09TQ0dbV1tnV2d7c3N/i4ePi4eTp5+bs7uru8e7w8/Hw8vDx8/L0+PT19PX29vf29/T29vf19fTy9PDx8vDy9fLx8fL08u/x7/Dw7+/v8e/v8O7t5+/u7Ovr6urp6+nr5+bm5uTl5ePh4+Hg4+Dd3uHd3d7c2drc2dnW19fY0tPQ1dXT0NTS0tPR0dTT09XY2dna2tre3d/g4N/e4N/d2tna2NjW19XT1M/P0dHPy8/OyM3NzcjMxcjFx8XIx8fGxsvKxcfHxsnIxsfIy8bKysbJy8zNzcvK0NDR09PU0tPU1NbV1dLR09HN0M/Nz8zKycnLycjJzcnIycrKy83Ky8rNzc7RztLU2dfW2Nja3N7e4ePj5OTo5+rp7u3w7+/v8PPy8fP29vX59fX29vb19fb39/T19fPz8vLx8+/y8O7v7u3w7/Dw7u3t7fDt6uvu6u3v8Ovr7Onr6ujt6Ojo6uXm5uTj5eDk3+Pf3uDc393e2tnb19bW19bW1tbW0M7Pzc/Ozc3Mzc3NyM3Lzc7TzdLR09nW2tfY2trd2dnZ2NbV1dHRztLMys7SzsrOyMbMxcjIx8bHzMPDxcTGxsTCxcXGxcTFxsHIxsLDy8bFxsPIxMTIyMrKzsnJ0NDTzM/Q0dHS1dLSzs3Oy8zLycfJyMTCxcXIxsnFxcLHxMbJzs3JzM3K0NDQ0NPT1NnX2dvc393f4uPl5ebn6u3t7e/s9O308fb29fX29/L19fTz9vT08vPw9O/w8fLx7u/v7uzu7u7r7uvr6e3q7Ofp7evs6ejq6Ojo5+nr6ebo5+fn5eXn5OXj4uLf4d/g3t/d3dva2NzY19PT0dbR09DSztDJyczJysfIzcrEyMbGycbHx8rLy8vLzc7Ozs3Q0tXQ0dLV0NDRzc7My8nJycfEy8TGx8fFwsbCwsTFxcHCx8S/v8DAwr/CwMXEv7/BwcnCwMLCx8LCw8LGxMfFw8bLx8nKzMrLzMrLzMjJwcHDw8G/v729vsO+vb2/wcHCvcHExMrIxcbKxcnPys3R09LQ1dfa2tzb2+Dj4OTk5ufm6uru7uzv7fHy8PP18O709vHy8fHz8vHu8e/u7/Hu7+zv6+rq6+3q6Orp6urr5ubm6efr5efm6Obm6ebl5uPm4uPj4OPh5OLh4N/f39zd29nW2dXY2dfU0tHR0dDOztDMz8zNxsTAxMbEwsHDwcTBwb+9wsC6v7/BwcHDw8TCxcbIxsnJxsbGyMTBxMbMxcLGwr7Ew7/Dwb/EvL6+wL67wb7BvsDAvLy/vsC/vb28v8LBvcC+wL2+u7++vsHCvsC9wca/w8C+wcDAvr7BvL+9uLa6u7Wzure5uLi4trm8vby9vcLDwcLDxcTGyMrIy8vN0NHW0tXY2tnc3OHf4uTm5ejp6Onp6+zr8e/y8vLw8fHv8e7v7/Hx7/Du7u3t7err6unr5ufo4+Xm4+bk5uXp5uPi5OLk5OLi5OPh4uTi4eHg4d7d3dvg3t/c3NvY3dfZ19bV1NHO1NHN0MvIzMrIycjHxr+/wL67vb2+trq5ubm4uLaztrS3tLiztrevt7e9tri7u7y9vr69vb+8wL+7u7y4v727u77Durq/vcG7vL69vb26vbm5u7y6ub2+vry8t7u3tra+u7q6t7i6u7u9t7m1tbi5trOxsq+2sLOxs7CvsLStsrK0tbOwsrK4tLe4uLm8ub6+vMC/wcHCxMbGyszMztDR09TV2dra3uHj5OLg5OXl6enq6+zs7Orr7e3t6+ns6erq6urt6ebn5+vn5uXm5eLk5+Pk5eHi4OTe3t/k3d/e39zj3uHe4t7e2+Dg3dza3dne29fa2NjU2dDW09TT0NHQz8rNycvHyMTFw8PCw769ubm4trm4tri2sLKvtbKxsbGxsa+xs66zrauxrrSysbWys7KytLqzurS4tbK7ura2tLi3ur25uLm3ub22uri4ury1tri5vLm3trazuLm0urS1uLiytLW1srS0srGvqq6uqq2vqK6sqKytrqusq6ioqayrq62ura+usbCutLG1tLW4vLa5u7y9w7/BxMLFycfJzM/R0tbV2NvZ2t7e3uXg5eLm5ODm5+jl5enr6ebl5ero5eLi5eHj4eTj4OHg3eHh393e3t7d3dzd3Nvg2NzY3dza29zd29rY2NjW2tjW2NjW1dfW09XR0tLRz8/Ozc3HycfGyMXFx7/Dv8G/v7y7srK4sq+yra2ur7CurKqqrqqsra+sqa2tqKusraurraqnrKmrs66qsbKwrrKzsLO0sLGytra1urS4tbezs7a5tLa0tbS3srC3srO0sLS4tLGws7G0sa2rrq2uq6+zqamoqqinqKelpKalqaWnpKioqKOnpaarpqmlp6mnqaqura6urrGysbK3u7m9vr3AwcDGyMjJy8rPz9PS1NbT2djW3dvb3dzf3uDd4ePf4eDh4d7h3uLe3t/e3drd29na1tjZ19zY1tbW2NTW19bX1tjW1tXX1dTW1dTZ09bU1NbT0tPR0dLS0c7O0MzLy83IyMjIxMPAwsG/wb+8urq4uLe5uK6trautqqqorq2pq6moqqiuqKWtrKakq6OsqamopaKfnaGeoqCop6+tr62xq7CrrbSttK6wsKyyq6+ysLW2tbGvr7CysrGusrCwsK+usrOuqq2qrKqtqammqqasq6WkpaekpaSpoqakpZykn6KloaWfoqOhoqSloaOopKamqaWoqKmqrrKurrKwrrO7trq9vcHAxMTGxcrOzMzNzs3S0tHP09fT1dHW19XW1NjX1NbW1tTU2NTU1dPT1tbR1M3Qz9PN0dDQz8/QzcrPzs3Ozs/Oz87OyM7OzM7Mz83N0M7LzM3NzMnKx8XGx8TFxcDBwLu8vLy7u7i4trK0trG2r7GjpqGjoaaopqWnpKOloqOnpaWnoqajpKalpaWmo6ijop6ampadoKOjqqmppaqqqqmssayqq6yxq7Cyrqqrs7OssKuss62trLKtq6uwrK+pp6mmqailrKWop6WgpqSloqaopaCio6Ggnqaco56foKCbnJ6dnZudnp2enZ6fnqGinqWhoKKhpaerra6vrq6ws7G1urq7vL6/wcDDw8LDx8TGyMXDxMXIxMbFx8nLycnLycjIy8rLz8nJys/LysrNzMnMy8jKxsTExsfHycbLxcfFxsfFy8bDx8XHwcbEwsfHxcXFwsTGwcLBwcPCv7zAure7trS0tLOwsK+vqaupqKeoVlhcWmJmZ3F+iZCQkpyanZuYnp6hoaSmpKKhn6KioKmfnZqXlZKWnZyhoqehrqqjqamopqWprKemq66srrOusaqrraytq6mqq62nqqaooainpKWoqKaipJ+npaKhoqGhoaKcm5idnJ6fnJefmpiYm5mVk5eOiYF0bWxlX2BaWldcWVZhXWZ0eIKIkpyepqWorLCrsrSytLa2tri0tLS0tbe0ubCytLW1sbe0tri2t7q5vL69ur28ur/Avbu9vru6vb+9vb+6vLy+vr+9ub2/vMC/vb6/v769vry9v76/vby7wLu8v7y8uLy9t7a8tLC3rqispJ2cj392bW5hXV5YTCYnJiYnJSgkKS4zPklRV3F6h4+fnKGhn5+gm5+gn56inpucl5WZmZKYmp6koqKjpqOqp6KhqqSpp6ipq6qopqmqq6isp62nraanp6qlpaWgoqKkpaGfoaOfnp+hoJqhnp6alpeQj5OWlpucmJmQhnt1Xk5AQDUoKycnKSgqKCkpJykrKycqKCkpMTc8S1RneYqdpqmjqKirpaeoo6Whn6KknpmenaGgnqCdo5+eoKakqaKnp6qqrLCqr6+xs7CwtrCusLKxsbS3tLG0sLW0sbOytrO2sK+1sLW2tbG1trezsrGzs7Kzr7K0rbGtsayohHRpU0c8OTItKCYpLCgnJSkmJicnJyclJSYlJCQkJSUkKDM/WoKVm52cmZmbmZuam5qdmZ+ZmZSUlpedn5+dpaKipKWjpJ+ipKOkpKOlqKipqKWmp6anqaWkp6ahpKajoqKfoqWZoJ6bm5mdm56cnZ2dlpWQiZCNmJmYk4VkSjctJyUnJyUkJSYmJSYnJygoJycoKSkrKikpKSorKSkqKCw0cZWcnJSYmJaWkpCRjoyMjoyMjIuRj4yQi4mIiouOj5OQkpaTk5ebm5qcnqOgo6Kjp6Wko6impKeqpailq6iop6mqpailqKWqqKinp6mqqaqoqKaoq6uoraemq6WhdzEnKScoJygnKSgnJyknKCkmJyonKSYmJiYmJiQoJiQjJCEjJTpxfouUl5eam5qYmpmbnZicm5eVl5KYnJiXmJ6cnKCjop6jn5+hpqWioqCnpqSmoKGjoaOloZ+apKSimqCgmpWdm52gmp2alpyblpyam5CSiYWPjZGUjoR3NCIiJSUmJCcoJiYnJycnJygpJygpKSgpKy4pKikrLSgqKCgpKWeEgoiNioKJi4aFhISHgoN/iYiJgIuHh4aEh4WGhYaHiIWIiIaIiYiJjI+PlJKUkpiZk5mVmZmamZmWl5qZnJqYmJyem5mdnZqcnJmampycnZmjnp2bnZqempmelHEsJycqKiopKCsnKCcpKSwpJygoKCgpJyYmKCYlJyYkJSUlIyQwZG52foaPlZCSlpOTmpiblpiamZKWlJWVkpyWnpyenaCYnKScoJ2eoaKgo52epp+jn5ujnKGgoKCfoJuenJubmpaVmZWSmpiWmJmWmI+Pi4SLi42HgoaCbC8jJCMkJiYpKCYpJygnJygpKSgqKSkqLCkqKSwqKCkqKikpKSpXdn2Ag3x+fIJ+gIiCgX5+fX18foB7fX93d3iBgHt/fnx8fX+AfnuGenp/fYOBgY2Dh4eJiYiLjoqJio+KkI2Ri42Oio6PioyIipKQjoaOjZCPjo+SkpaUkY2JkJBnKScnKCcnKCcqKikqKCknJygqKScpKCYnJygnKSYnJiQmIiUhNGRtdnN9gY+Ij5eXkZOXnJeYlpuVlJCRkpKWkpWWl52gm6KeoZygoKCeoaaenaKen6KknaOgoJ6cmZqbnJeZn5iXmZmZl5OSmJWRlJaPkouGgX2Cf4R9fGw7IyYmIyUoJiYnKicmKSYoLSkoLCopKikqKSsqKispLioqKigsYnd9fHt+fnt7enx1dn14dHV2b21vbXJzcnFzb3V2dnt3cnB4dXB4b3dyd255cHBzcnZzdnZ2fHp7enp6ent8f35/fn6Ef32Dg4B7fn6Ag4aDh4SCg4iKiIqLh4GFYionKSgqKCopKSoqKikpKCkqJysnKSknKSkmKScnJyYoJCEjITNcanN4cXN5f4aMj42RlJOQkJaWj5qNkYuOjJWRm5SWl5+go6Gjn6CjpqCkpaOjoaCloqSgoKKhnZycmJiXlZiYkpSVkpmOkpSVk5OLhYyFhn19foGDgnhpMCQkJicnKCcnJigoJygrKycoKSkpKi0qKiorKyorKywsKysrLFt8fXlzcXJvcW9saWxtZGtnYWVnXl5nY2hmcW5wb3FsbmloZ2plYmBZWFFXWFZSUlpVTVRWWF5iZWJpbGhmbXFmb3Jvc2xwbm1ydW91dnRzdnV0c3p2foB8eHyAf2IrKSspKSorKikqKisqKisoKCgqKCgoJicoJyYmJiYnJiUjJCQwZGxub3p1end8gIWKiYmRjZCNk5GOjpCUj4+Tk5aWoZyepKKlp6elpaalpKOoo6aiop+jo6SlpKSemp2ZlJaUlJGSkpKUkZKPkpCRiYd9gX98fnyBgoBzZDIkKCYoJScoJycoJykrKCktKioqLikqLC0tKywqKy8rLCwrKi1ce395cHRkaFplWmJdWV1aZGBdYGBmYmhpamlpa2tkVk1EPDcqLCgsLSQlJCYlIyImIyIqJCopKDAvNDZCTltcYWllZ2lpZGlybGhoa29vcG5tbGxob3JzfHh9gHxbKykqKS0sKSsrKisoKSkrKSkpLCgnKCgoJykqJycmJiYkJSMkMWFxdm9zcnd7bnl6goKHiIiSkpSUlZWMkI2Lj5CWmZmdnamkpaWmpqWmp6emo6akp6mlp6uhpaaeo6Sfm5iakJWUlpSQk5GQj42DhYR8eHN7enp/gYJ8d2UvJSIkJiYnJygpKiotKSooKiorKyoqKisrKywrLC4tLC8rLC0sX3mAe3JlZWZdV1hQVVZZVVleWFtebGdoZmpsamlpUjkgICEkHyUlIiMjIiQkIiYhIyUmJCIiJCQiIiEfIx1FXFRhZ2ViaWhoZmpubGZmZ2VqZmlrb2prdnV9e4V9YiopKy0oKisrKisqLSkqKSopKCkqKCkpJygoJygnJCgnIyIlIzdla3J5dXpyenxydXF4eYCGiYyQk5aTlZKPlZmWnZudnaSkoqekqaOqpaepqKioqKmlqaWlqKGioqChoJyanZmUk5WUl5eWj46Hi351dHd5eHp6goCFfXlqNyMkJCQoJyooKCgqKSopKysqKywqKyssLCsuKy8uKy4tLS8rMGJ8eHVsZWhkXVlTU01RTU9ZW15dY2JkY2VnamNaWFZFIR8jIiIpJSMkIyYiJCYkJyUlJSYiKCUiJCQjISIiRVVcX2FiZmxnZGNkY2ViYWlfbGhrcG5yb3R6en59hGAtKikrKisqKSouLCorKysqKygrKSspKCkpJionKCglJSQnIyU2bXJ3dnl3dHx4d3V1b3uBi4yPlJeWlpGTlZaZmJqbnaWmpKippaSnqKqrpqaqp6yjqaappaajqaOkn52cnpmam5iRmpealI6Pi4h3dXd8e3x6foCFhoR3azMkJSUlKiYnJycsKSosKSwqKywrKy0qKissLC0sLDEsLCwrLS5genprZ2RkW1NeVVRVVFlRXGFfYWFiZWdlZWpkXVtVRyQkIyEjIyQkJCgjJSQoJyQmKCgnJicjJicjIyIlIkpdXmBiYGhlYF9bYFZfYWBnaGlqbXNteXV2d36Agn9fLCkrKzAqKioqKiwrLCsrKiopKyosKSopKicnKisoJygmJCQlM2xyeX1+fnx8eHd4d3d9goiRkZGVlZWVi5OUlJaZm6CjqKWlp6inqKiqqqmsrqmnramnp6mjqKappKGfnZugm5yXk5mVmZSRjIqGeHh7eX17e4KGhYeCemw0IyUmJycoKCkrLSkoKSsqKioqLSsrKy0sLy4tLSwwLSwuLS4vX3lxbGBoYGpeV1xVUVpOW1VcX1pcYGNgaGZjaGBcWEIkIyQlJSMkJiUoJyUnJyQpJyYmJCUoIyQkJCUlJSVPXmlkZWVpamxkW1xbXV5jY2JtbXN2c3F6fXd3fICBYSspLCsrKy0qLSwqKyorKiouLSsqKisrKi4oKikoKCknIyUmJTJnc3x6fYJ8fXh8dnt4fomLjZSRlJmVlZWUk5WbnJ2fn6eoqKqmpqirsKiqpq6rqqmnqKmlpqSooqWmoqOfm5mWlpWZlpSUkIyPi4F2en2Be3uAfoWFinpqOygmJiwmKSwpKiopLSssKSorLiwrLi0tLC0tLy0sLy8vLC8sMVh6ampmbFtcYmJbVVtXWldeYmJjXWNnZ2ZmY19gV2JGJSMjIyckJiQpKCcnJicjJiUpKSclJCQlJSQlJiIlSl5kZWpoaWllZWddXWBgYWhpbHBwcHF1dnZ6e319gF0sLCwqLCssKi0tLC4sLCwqKyspKykqKikpJyknKiclKCUhJCQ3bHR8fYN9fH17fHl6eHyFioyUkJCWmpiak5Wamp6dnqSjp6Wqp6ekp6mqqqesrKqprqesqqqsp6aioKGhnZ6cmJSZmZyTmJaOjoKAe318f3yEe36IiYCBbzQmJiYoJygoKikpKCssKiwsLSwrLi0sLCwtLi4uLi0wLjEuLjNaeWtlYV9gYFhcYGJWWFpeXmJhX2BlZ2VubGVnZFxUSSghIyUlIyQjJiUoKScoKConJyMpJyQkJCUnJSIlJVRhbGlsZmtra2RjZ2BgY2RmZ2hvdHd4eHp7e3x9e31gLSsrLCwsLSwsLi0sKisqKioqLCspKSopKScoKCgnKCYkJCQmMWx3en6Gf3yBfHl5fX5+houQlpWYmJuTlpSYm5manaKkpKiqpaerqq+oqa+vrKWrp6erraunpaijo6WknqSdmZ2ZmJeXlZWVkI6Gg396f39+foKHhImHe3AyJCclJigoKCcoKSkqKygsLCsrLy8rLi8sLi0uLi4uLy8uLzIwWXNqZmdiZl1mWF9bWVJZW19lX11eaGtiZ2hrYl1fWkcjJSEnKCMlJyYrJycmKCYoKCUnJiQoJCUoISkkJCVLZGdsbGtpa21mYmNdZGVra2pwb3Z0eXh6foB8gX95YS4uLiswLiwsLC0tKywtKy4rKyksKisoKigpLCknKSYmJSQmIzZrent9gYCAgHx9e4F8hYeKmJOanJWYl5KTkZian6OooampqKexramspqqrq6ywr6uuqqmnq6ippqWkpJ+jnJibmJmZkZqXk4uLiX93e3yAhHyFg42Ng4FvMScjJikpKSooKigoKSssLS0qLCwtLy0sLS0tLy0vLy4uMC8uL19waGhiZlZkXV5lUl1dXFhhXmVoZWZmYGRkZGtfWlhHIiUgISUkJCUlJSQmJiwnKScnJiUkIickIickIyYmS2Joa2ZsaGhtaGdpY2Fma2hsaHFwdHV9eX98e317e1ouKyssLC0sLiwuLS0sLiwpKyssKi0pKiorKyonKCkoJyUlJSUwanN7gYR+f4B7gYF8eYCLjI6XmZmYmZyWmpebm5+joqSnqKeqrqqrrK6wqK+prqyorqypp6eqqqaipaagoZ6enJeamJiWk5aVjoiFeX+Ah4CAh4KLjYl+aTcmJCUnKCopLCkoKiktLSoqLS0vLS8tLSwtLi4uLTAuMTAvLjBOb2tlamlsXlxfYFxWXFpaX2ZfYWFnZmhqZWJlYFtWSyAlIiQiJyQkJiYoJSYnJygkIy0nJykjJSUjJCUqK1Boam9qa2xxa29sZmJgamlpbW91b3p2fH59f3h7fnxaLS0uLC0uLSwsLS0tKywrKysrKiosKyoqLikpKCgpJyUlJCQlOGZ5d3qCfn57fHt+e36CiY2NlZeUmZuamZmZlpebo5ykp6SrqKytq6mprKyorqytrKquqKmnrKimpKSloJyhmZyZmZubmpubko+IhH6DgoSBgYSIi42CgHA4JSgkJicoKigqKi8rKSorLCssKy4tLC0vLy0uLy4vLy8vMC8wWG9jZWVkX2VgW1ZXVFhXZl1iXV1pZ2dkYmZlX1lYU0wkJCQkJSIlIiQlJyUlJCcmJiUlJiYqIiglJCMjJCZSYm5xZ21ncGlobWhfaW9tbHFxc3Z3e3t5e3uIfXx7YS4uMC0sMC4vMywtLC0tKyssLSwqKyspKSwqKCkqJyYnJiQkIjJob3l+f4B8gHuDgnd+homLi5ibl52Zm52dnJqan6ChpqWsrKurra2trq6yraytqautr6msqKqqpqWhqaKfnJ2cmpicoZSXmJGOjX+DgIV/gIGDhYuNh4RzOCgmJSgnKSkqKiopKS0rKysrMS4tLSwsLi4yLi8uMS8xMC4xMFlwa2JkYmJkZFxbYFlaXGBkZWZjYGxnZmNjaWlaVlI7Ix8jJCYkIygnKSQpJyYnKiQkJSIlJCckISMlISUjTl1laW9uc3BtZ2NuYWBrY29qcW91dXN7fnyBgXp6gFkvLTAwLi8uLS0uLC0tLiwsKywrKysqKioqKiomKSkoKCYmJiU1c3x7gYKEgH5/fn96eH+Iio6Tm5iYmpqanJ2doJ2kpqSoq6uqrqiqq7CqsK2rq7Kvr62rqq6ppqinoqCin52fn5ubnZyblpqSjo1+gISHhoSCiImMiI2AbTckIyQnKygoKSgoKywtKyorLCstLi4vLS8uLC0vLi8xLy8yLzFWZ2dfZ2dgZWBeVlpZXV9gYmFhXmFkaWdpZmdkXFdTSSIjIiInIiYnJCcpJSQkKSgnIyMkISUmJSclISYjIU1manFvZ2pxcGtxbGpiaHNwbXR0d3Z+e32Agnl5fnhhLS0tLS4tMC4vLjAtLSwtLi0tKysqKywrKisoKigqJiokJyciM2l5eYOFgIGBfH+HfnqFi46PlpabnZ2gnJaVnpqhpqOipamrq6mrsK6trLCxra+wrqmrqa2uqaappqijoaSgnpuZmJeam5eUk4+LhXuAf36BgoaLj4qIf3A6JyUmJycoKCgoLCsqKyosLS4tLC4uLy4uLi8xLi4yMC8xMTExT2xjaGVkZGBlXlZYX19eXmJmZGZraGtnZ2VoX1hRU0UhIiUjIyIjJScmJyoqJyYkJychISIkJiQlIyYlJCVOZWhrbnBwanBqbWtcZ21tb25ucnhyeX15fH2BeXt3YTEuLy8wLy8uLy0wLi0tLS0vLCstLC0qKyopKCsoKyklJiUlJjVvd36AhIKDf4KAfX55hIiOkpuXmZycnJialZudn6CjpKevrK2qrqqsrKyvrq6rra6tq6ysqq2oqqOopqCknaCdmpefmJqUl5aUj4F+f4GGf4OIi42KjX5vNScmJygoJyorKSorKywsKyotLS0uLC4uLy4vMC8uMS8xMDAyMVZnZGNoXmZlYV1dWFVYYV5mZ2NlZmJfZGhiZ2dcU1A/ISAkICEiIiMhJSUmJCQkJCUnJCUjJyUlJyYkKCEmR2ZpbW9tbHlwZWtrZmNncGZqcXRzc3V7e4B9enx4e1gwLzEvLy8wLzAvLy4uLi0rLSsuKywpKiwsKisoJyonKyYkJiI0cHqBfIGBfX18fn59gIWJkZGTmZ2ZnZ2elpqel5yhoqamqK+ssKqtsKyoq6+sr6yssayvrKupqKikp6ikn5yfn5mZnqCdlpiUkIuBen+Bg3+BhoSMjoR/czcmJSklKSknKSksKS4rLCsrLi0tLS0xLS4wLS4vMy8yLzAxLy9UZGViYlxjXWdYXV1bWFxZX2NmaWdqamdoZ2NnYF5UQh8fIyIiISIiJCkjJyUmJCIjIiQiJSUjJCIiJyIlJFRpaGtsbXJ3ZnNjaWRrbGtxcXB0eHB3d3uCfoJ8fnRiLy8xLy8wLzAxLi8vLS8sLS0sKywtLSwoKikrKCgtJycmJiQkMmx1eX2EgoR+gn1+g3h/iI6WmZWemqCal5mYmpqloqWlp7Gsrqmzrq2rr6+sr6yora6oqq+tqqqop6eipKSbnZqfmJmbmp2XlJCRfoGGgoaFh4SEiIeKf243JSUlJyooKSktKiwtKSsrLS4sLywuLS0wLy4vMDEwMC8wLy8wVF9jZ15cZWRhXVJXU1xeaGFjZGhrY2dna2lsYlxVUjwgIiMkJCAjJCQlJSIiJSQmIiUlJCQhJiQjJCkfJiRRZmpvcWpvcHBvZ3RkaGlncm96c3V7dHJ4eHR7doB6Wi8uMDAwMDIvMTAwMS8vLi4tLCwtLCwrKioqLSgoKCgoJSgmJTJrdnaBhYR9fIKBgoF/goqRmZyRm5uam5SemZeen6KfqKqlqayurauxsqurr66trK2urK2uqamsp6OlpaGinZ6dm56empqZm5KPj4J+e4N9goWEhouLhHtuNSYmIycnKSgrKiksKy4tKysrLC0tLS0vLy4wLy8yMDAwMDEwMElbXGBbXlxfXVpaXVBbW2RhZWRiZWJpZWVgaVteVFA7JCIhICAgJCAjIigoIyQlIyMnJyMjIyUmISEjIiEmSWJma2hwcWxyb2tmZmZjampxcnd1c3N4en11eXh8d14wMDIvMC4xMDAxMC8uLi8vLi0vLSwsKiwqLCkpKCcoJiUlJCQ2b3R4e4WEiIWBg398eYCJjZGRlZ6bn5mToJiZm6OepKSorKytraqwrK2srq+sr66tsKuoq6ytqqiloqGinJ6fmZqbmpidl5eXj4yAfYSEhH+Eg4uLjYx8dDgmJicmJygtKSwpKysrKi0sLC0uLi0uMC8wMC4zMDExMzAwMi5KWWVdXVxhZGRdVldVXmBdY19iZWBlYmRfWl1ZW1tOOx0kISQhIyMkICcmIyUlIiYhJiInISYhJyAgIyYiJ0tfaWlqbWxrZWxoZWlkZ2RqdWxxdXR6eXZ3eXZ3dXRcMDAwMDAwMDIxLy8vMC0xLy0sLiwsKywsLCkrKiooKSonJCUkNnJ4fYKEgH1/eYCBe3uBiJKRmJihn5mYm56bnJaZn6Olo6eqq6uss62sr62srK2sq6qqrKqsrairqKajo6GcoZeclpqdnpqblJSPg3yBgYKGiYOJjYmKgHA1JiclJicpKSkpKy0tLCsrKy0uLy0uLywvMDAvMDIvMC8vMjEwUFpYW2JgW1xdU1tZXWFfW2JfXF5iYGNlYWNiXVdUTkAeHh4hICAhIiIlICQkIyEmJSQiIyMlIiQlICIkIilMZm9pZmppb21wYmdiZWhqbmt1cnF4d3dzeXR4d3NwVS8wMDAyMDEwMTAyLzEvLzAwLy0sMC4rLCwrKSgoKCgpKCgkJyxtcXuEgn+CfH+Cf4F8hIWNkJqZm5abnpucnp6cnqCfpqioqq2rrqytrK2tsKuprq6sqK2rqayvpKWhp5+goKCgnZ2bmpyXlpaQhYh/iIGBhoOFh4eMjH9uOiopJicpKyonKykrLCsrKyssLCwwLTEuMC4xLzEvMDAwMDAvLkNbW2NgYl9XU1tWV1dbWmFjYGFgXGVlXWRfY1dRTlQ8Hh4cHiIjIR4iICAhIiIkIigkJiIlIiIiJB4gIyEkTGZoZ2hnam1sYGRiaGxlZ21xbW5zdHFzeHdwc3N3b1MuMDIxMDAzLzAxMC4wLy4tLSwsKywsLCorKikpKScoJiUkJCc1aXR4fIKDhXx8fX5/fnyIi5GXnJudnZ6ampqbnJ6coqOora2tramurK2wrrKxramrsKysqampq6iopaKjo56ioZycmqCdnpqTkYmEe36ChoKFg4iHjoqBbDUlJiUlKSkqKykqKissKi4sKywsLi4uLi4wLjAvMzAxMTAxMS9HXlNbZGFbXFhbVlNYW1tbYWdfWWJnYGdkXmBWWFZNPx8cHxwdISIjHiMhIiIhJSIkJSInIyYiJCgfICAmJk5hZ2doaWpvZ2hjYWNiaWtmaWpzdXRvb3N1c3ZydWpVMDEyMDEyNDEwMDMvLzAxLS0vKi0tLSwsKSosLCoqKCklJiYmN2d2eX+Dgn6CfoGDfnuAipGPlJecmZ+ao52amJufn6Kjpaipqq2rqKypsq+qr62rsKurra2sqamlpaeno5+fmp2ZnZyZnJWYlJOIgIF8goWBgoWIjY2JhG00KCYkJSkqKSktKywrLC4tLissLS8tLi4uMS4vLy8xMDAwLy4vSVlaXVlZZGBfWVhZWVpeZWNjYFtgZmFkYWBgVFBXRUMfHyEeHyAcIh4fIyIiISMjIiUjICAnJCIhICAeHypHZmxjZGVvY25nYmhgYWFiaXNua3Fxbm5qbm5wcGxoTTAvMDQwMzEwMjIvMTEuLi4uLS4uLSsrKiorKikpKScmJiQnJTVqenl/hIB9gYGDgYJ9g4iIkpidnZidm5+bm52bo5+kp6Ssqauqrqyurqirrq6tqKmqq6usq6qrqaGhoqWgoZyanJyZm52XlpGTioR6hIODg4CGho6Ih4BoNCUnJycpKCotKSoqKiorLCsrLCwtLi4yLS4uLzEwMC8yMTEuLUNUYFdhYltZWVlWV2BeYWRiYFxYYlteW1xVW1VXSlM7GRocHR0hHB8gICIhIh4lJSQnIiglIiQiIyElHyAiQmljaGdyZ2xoY2pkYWVcaWZnbXBsbGxvam1wa3JpaFQuLjIyMDExMjAxMDAuLi4xLi0tLi0tKiwqKSkoKSgoJycmJiU0b3h8f4GGfYR+fXx+dYKHjJGUmJSbnpufnKGdm52hnqSmpaeqqquurK6pq7CuraqprKytqaeqqKinpKKgn6CbnZqbnZyWmZORiImFenuEg4OCioeMiI1+dDQlJigmKCgpKCoqKiotLCwsLC0sLi4uLy8wMS4vMC8xLjExMS5GVVthW2BgXmBiXVhbXmBeYWNoV2JmYF1aX1xaUlhTPhshHCAdHSMdISAgICIlJCIgIyMhIyclISIiJSEjIktiY2NvZW5fY2BiX1thYGZraGhzbW1nbG5ycXBoaWhRKy4wMDEzMDAxMDEwMC4uMDAtLS0wKywqLSopKSoqJyclJyQiOWx1fIGGgX18gH1/fHl8h4mOj5KZmpyhmJqWmZ6hoaKkpKasq6yqsKuxrKyur6mwqqyrrKyqqKOjpp6hoJ2hnZyamZ6emJ6WmJSKiYCEhYCEiIyFhoyDf3E5JSUnJikoKSkrLS0qLywtKy0tLS4uLTEtLi0wLzAvLi8wLS0rQldbXl9kXl5eXmFWXl9gYWdgY1laXlhbXVtdXlxXTkAdGx0eIRwfIR4eHyYjJCIiJSIkJSMgISAjISIjHSNGY19eYWdnaGZjZWtgXl9iaWVtaWxwcm5wbGloYWxfRCsrLjAyMTAxMTAwLzMwLi4tLi4vKyssLCwpKSgpKSgmJyckIzJudnh/hH2Ef3d+gnx7fISNkJOXlJibm5ubm5mfoJ+jo6WnpqqsrauprK+tqqqrrKisqKunqaunqKamo52hoJ2cnZmbmp2Xk5KRioeAg4SFhYSEjJCNiX1uOiUnJiYpKikrKSorKikrKi0wKy0tLC4vLi4uLy8xMjAwLy8tLEhcXGFmY2djaGFkXFtbY2BbXl1hV15XWl9hVFVYUVI8GhocGxohHh0eHh4fIiIkIiYhICQlJiAfISEfJB4eRWJcamltY2FkZWRiXVxfZWFqamBsZ2hsbW9rbF9lXEMpLS0tMDIvMTMwMC8vLy4wLS0vLSsuKistKyspKScpKCYkJyU6cXV7eYeBfX17en1yeX6GjY+SmJaXmZqZnpeenqKkoKKnqaqpq6qqqqyrq6yuramssquqp6ymqKSjop+jop6am5uZmJmXmJaRlIyFf4eFgYeKh4uJjYl9bzMmJiglJioqKikrKykqLC0tLyorLCwvLy4vLi0wLy4vLy8vLi5EXWNmamhrZ2dmYWBhWmFhYFhXU1hbXl9bU1RXVFRKPR4bHRsbIRwbHh4hIyIhJCUkIyIkHiIfIiAfHR4dIUZdX2VgaGVlZ2NiW1heYF5jZmlpZmptZWRlbGhmXl5CIikqLTAtLy8wMS80Ly4wLi4tLCwsKyotKSwpKikqKSYlJCYmM21xfH6Afnx9e4V2fH1+g4yKkJaZlpqcnp6coaCboKGgo6ioqKmpr6ipqqurrKqprKynp6qqqaimpKGmop+empmZmpuWlZWWkomJg4GIg4SHhomIkYyHgXs5KSUmJykqKCorKSktKiwsKistKy4uLS8tLi4xLi0uLi0tLCsrUGdsaWluaGtiYGZiW2RjWlxZUltdYF1bX1hbWFxQWD8gGRwZGSEdIiAhHyAjIB4iISIjJCAgHyMbHSIdHB9EVWNhZmNeZVthX19YXV9kYGFaZ2lqamtoa2hgX11YTiIlJystLi8vLy8vLzAxMC4sLi4rLisrLCoqKiopKCcnJiUlJDVudHx9f4B+gX16eXZ6foiOjZCXlpeam52cnJygn6CgoaWlp6mrqqewp6qsrKirq62rp6ylp6WjpaSgoJ+gnZyakpmblpWSlJSPjX+FhYqFiIqJj42LhohqOCUmJSknKioqLCopKi4rKiwsKywsLC0vLS4uLy8tLS0wLy0qK0ZnaXNpb21sa2ZcY2NfXF1jWlVdVF5bXlpaXk9RWVE/GB4YGxsaHB0eHiUgHyEiISYkJB8hISIiIRwiHh0bSlpcWmNfa1tWWV9WWVhcYGFfbWhpbGprbWtkZF5fUj0jJSYpKiwsMC8uLy8vLi8tLSsuLywqKiwqJygpJygmJiUkJyU2aXF4fn99gIGAe3h9eX+DioqRkpKWmJaanJyem6CboKOjpqWqq6umqqqpqa2qpqimqKqpp6elpaKhpaCcnZuemJ2anJeUl5SPj4KGhYKDh42LhoyOjoOAazsmIyUkKigpKCwpKSkqLCouKy0uLiwtLi4tLi4vLS0sMC0rKixRcXJvc3RscmduZWNnY19aXFRSUGBcVVxZXFdVV01PPB0fGyAbGh4fHx4fIR0jIiMhISMgHyAdHCAfHB0hHUhdYl1hXlxcX1xcXVZYY2BcYWVkZG9qaGZmaGJiXl4/JiIiJigqLS4wMS8uMC4uLS4tLi0rLCoqLCsoKSspKSgmJSQjNWt1d4F9fYB2eIB7eHJ9go+MlJCSmpaUnpmem5ufoKGlo6app6eopqmqqaWpqaarpq2praWmpKijoZ6hoZqcmpianJyTlpOUlo+KgH+BhYWIiYWNko2DfHQ3JiUnJScnKyosKCkqKywtLCssKysuLCsvLS4uLC4tLS0tLS4qWXZ2dXV0c3JrYGdkX2BdYVpaXFNTWVlbWFldWlZUUEAaHhsdHRwbJB0eIB8eIiQdICIgHyMjHh8aHB8gHCFHYmFiXllhX2BfXVtWWlZbYGJkZ2VpaWlhX2RpZ2FSQSEhJCQmKiowLC0uLzAuLjAtKyssKiosKSkoKCkoJycmJSMkJjZudnd+fHx8d3t8fnh0fIeDi5CQj46Vl5mbnZ2eoJygoaKjpqeooqapqKmpq62rq6empqiqpKeipJ2jl5+bmpuZnJyclpaSj4+Lh4KDg4aJiIKLjY6LhXpwMyclJyYnKSsoLCorKSosLCorKiwuLC0uLiswLy0sLDAsKysoK1R1fnd6cHRob2lkY1xcXFlVV1NMU1lbV1taWFtgW09BGBgdGh0cJSAdHx8dHSAhICAgISEfIBsfHiAhHBwfRVdXXmJfXV1bVlVXXFldWGBXZGJgZ2RoZGpmXmVlXDkgICIkJCcoKyssLS4sLS0sLC0sLCorKykqKigoJygnJiYkIyEyaXN6eX2Cfnx/f3x/cYCGh4WRj5SUk5WanZ2cnp2boKOlpKSkpKiipKukpqikqKmmqqOjp6eko6CfnqGfm5qZmZWbk5OQmY+Ri4mEg3yBhYOFh4eIj4Z7dDkkJScmJykrKikqKissKSotKyoqKy0rLCwuLSstKy0tLC0qKSZYeXl6e3dycHJuaWJgXVxXXVNRWFJUVlZUW1JUW1dVRiEhHB0hHxwfHx0gHyAhISIgIR4eHB8hHxweIRsbHElZW15fWmBUV1hXWE5NWlpbX1hmYm1hZmVsamNiaVREHiIjIyYlJiopLC4rLSwrLi0rLSwuKysqKCgoJykmJiMlJCUjM2Z0dHZ8gX18fH2DeHd9e4eMi4yRlZKWlJecmp2boJ2goaCkpKWkqqGnpKiqp6eopqGloqSgoaGioJ6dmZqZmZiVlpOSkZCTj4aGfHh8fYOFioWMh42Jg3Y1JSMnJSUoKCosKiopLSorLCkrKissLS0rKistLC0sKysrKSYoXXx3eXh1dXRrZmNiXl9WWVdRSUhLSldWXFVQWVNaUE5WRkA4LS8wKiMlJiAjICMiICAfJSYnIyktMTM5QU1YWmBWWlteXVxXVlNPVFhcWFdfXWlnZWtgY2pkW1lfSR4fIiAkIyQlKCksLSsqKiwrKi0pKikpKisnJycpJicnJCQlIzVvdnqCg4CEgnd3eHV3f3+HhoiRkpSTlJuVl5igmaCbop2go6Wipaenp6WlpaWhpKanoqKkpqSjoZ2dnpyYnZqYlJOXk42SkImIg39+e32Bg4OHioSGhYR2PCgmJSUmJSkoKSkqKiksKigtLC4qKSotLC0rKiwrLS0tKSgpKFd4f3h1dm9wbmlhZWNjV1VYTkxMT0hST1VZVFtWU1dSVFNUXVhUUU1RVExPSkdHSFFKRU5IUE5SUFJdVVhSVlVXVlxWWVdYW1ZbUlFSUlRaX11mZmVmZ2BlZV1bY0UaHR8hICIjJyUpKSktLC0qKywqLCkpKSkoJykpKSYlJiQiJiQ5cnt8f4B7f392e3lycnN+gIWMiI6UjJGWlJWampudnp2gn6KhoaKipKakoaOip6SloKKeo6Chn5qim5qgnJaVlJyVlo6RjY2Jgn11d3h9hIKAg4KLh4qJfzknJyUnJSgpKisrJygqKCssKSwpKiwpKSoqKisrKispKikoJyZYdnt2dGxvaWxtZ2ZgXFlPS1BOTFBQVlBLTlRZTFRTVFZWUFtbWVxUX1xgV2FgVlthU1JOVlBaUFdUUFZVWFhXVlRWXGBXWFFXXV1bWFlcWGBcX11lZGZmaWpbVllKHB0hIh8iIyMlJSYmKykrKispKCopKSgnKSgmJSYlJiMkKyMiO3B7eX97en19eXl9dW1zdn6AgIeJi5GRk5SWlpqbnJudo6GfoaKepqOjo6GhoKGcpaGkoKCfoZ2inJubnZqVl5SVlJKTjYiNh4N0c3VzdH9/gYCChYWJhoFCJCYmIykoKSkoKikpKCosKSgqKSwqKi0sKikpKioqKyYnJSYnXHl4cHNvb2pmY19gXldPTVNWUE9RUlVQUklMTk9QU1dLUVZNU11VW2FVWltXX11bWllZV1ZVV1ZaV1ReWllXV1FZW1NVVFtTVVZYYlxgVVhXWmJbY2FlYV5nY2BkQhYdHyAjIiAiISQkKSsrKCcpKCknJygmKSYlKCcnJSQlKSQjIzp2dnt5gnl4e3hyc3B3eXR1eX+GjIqLkZKWlZSbl52aoKCanqCioKGfpZ+goaKhoqKho6SgoKCfmZyZlpiYl5GWlJGOkouHgYB+eX15enZ8e3+CfYCDh4J9PCcjJyYmJSYmJyopKCgqKSwsKCorKisrLCksKysqKCooJiUpKFdzeHhub2lqbGJcV1taWFlWV1JSUVVPUE1QVk5OTlFaUlxNT1VTUlZXWFdaXFtWWFhMWV9SWVVOVlhMUFZYVlNXWVpYW2BWW1pdYVxbYFlZVmBdWmFmZWJjZmZbV0UhGxwdHiEhISEhJCYmKCcmKCcmKSctJygoJCcpJSUmJiUnJCJCeH16f3tzdnV1dXZ5d3h2gX58d3+Eho2PjZOTkZSWmpydn52dnZ6foKKdn5+dn6ShoJ+gnaSfnJegm5iXjpeXlJSLin+CgYGDd39/f3qAe3Z4dniDg36Df0YsJiUmJiYoKSgmKCcrKSoqKiksKScqKyopKyoqKCgoJycoJidceHZ7bm5ra2NgV19cV1VaWlNYVVJTVFBQUE5UU1FPWlZPXFNYU1tRV1RZUFZbXltRUU5cUVlSWFBYW1ZaVlpVXl5bV2BaXlpeXlxZXF5ZW2RaW11hYWlcaGRiYGI9GxcXGx0gIiUgISEiJSMkJCUlJSgoJyYlKCUnJCQnKio2QlRka3R2eHFydHh5eX19eoJ6foN9fn58fH6Bf4eNkJWRmJiYm5qamJ2ampufn5+fm5+bm6Ccnp+Wm5yYnJiWlZWRj4uEhHuBfnuDgnx/gn1+e352eHp8fXJ2fn91alpNOCwnKSgnKCUpKCgpKiopJyksKigqKigpKScnKCgoMTtGZ3Jua2dqZlpfX1lgXVZXUFZZV1dVWVRZUFNJUFRXV1FaXFhTXFZcVVdfW1JbWGBaXFhWWllXV15bX1xcV1RVVF1VWVteYVldW1lgW1teXV1jXVpjX2BbXF1eYVpgRzQlISIfHiMgICIgISImIyQlJSYnJi4qLTM2OkNOT1ljZXN2a3F4bnlydHl2fYB7eXx6fX1/g39/h4d+gH+DhYqDjY2Pj5eamZqYm5abnpqbnZidmJyam5uemZmZlJORjYiJi42Kg4KHiIOFgoKBhoGEg4KFfH9+fXV5cnhzdHZ4fHhxbV5VSEYzMTMsLC0qKygpKiovLi0vMDpAQExaaGducmdkZGVlZWBlYl9eXlxjX1VYVlpdX05LUVJUUFdTTlhbUllXVltSXlxZXF1iZl5dXlxgWlpXYGFeXF5YYGBWUVplXFtcWl5aYlxfYFZdXmZfYVpfZ19eZ11jXF1bYV1UUkdHPDgyKy8nKSMjKSQnJE5LTlVfWWJkYmtmbGdlbmRvaWtyc3N2dXl+fXt/fYGBgIGFeoSDhn2DgIR+gIeIh4ODh4iHjY6IkY+QlZGWkZSSmZOUlJGUjpCJi4qJh4SEg4iJiYeJhImAiIOAg4WEhoSCgn9+gXh9eHp2d3t2cXNydXV4eHlxeW5xb2dlZWVibF1fZmhja2xudGtwa2ttbGlpZWRkZGVhYGdeYV9iXV5iWF9aXFpaVlRNU1RQVldXXVVQXFVcWldbX1pgYl1hXWJhZFtZY2JZX2BaWlZbXmFXV1xbW1NZWF9cYV1jXmZjZGRhYmhfYGBZYmFaVFdaV1JXUVFOU0xOS0dMTUVQSlJhZWVgYl5mZl9jZWVqamtudm5wc3t2e3x+eYCBf4N/hX6AhYWHhIqHhoiHgYaFh4eChYWLhIeHi4qMjIiNioqGi4uGioaFiYmMhomJi4yIh4WIh4WEioWEiIKFhYaGin+LgoeAg4GGf359e3h8enZ4b21ubHFsaWxxbW1sbXNyb3FxaWdqaGxpZ2dlZGhmaGlua21ma2VrZGZnZGhmYlpjYWRfXVtbWl1bWVVWWFlXWFxfW1xZW2JfXVhbWmVjYV1nYGZjXldiXF1YWVtgX11bYV1XXGFdXF1YU1tdXl9fX1hjY2tfXV5fX15gX1hZVldYVlBNUlRMTlVNVVZcXGBcZWVhY19jZ2FnZWlnaXlrbXZtcnV3fXaFfoCChnyDhXuDh4GBhIWBhImLhYmKioiMiYmIjI6SiIqHjYqMjoiMjYyMi4mIjI6OjIaKioiIiZOJiIqLhIaPiYSGh4aIjISHg4KFg4eIgn+EhIV8f356dXN9dnB6a25tb3NsZ2pqa2tnZ2lnaGlmbmxobmhraWtxb29tZXNrb21rZ2tpaGdpZWBkW1xdYGNjWl1aWFlfXl1VXF5eYmVkX2FlY2ZiaWJoXmVdZl1fYGBeYl1iW1hcYl9YWF5ZW1thWV9jYVlbYVxbY2FkYGZjaWRgWmZgYl9cXVdbVlRQTU1UWFlWWFVdYl9hZGVhZmZqbGhqaGpzc3d4dnh6fH+Bf39/hnyFgn+FhYSGhoeNiIuGh4WGho+MjIqPh4iNjIyKjI2Lj4yPjo6Pko6Jj4qJjYuMjYuRj4+MiouLj46Ih4mOiY2Ii4eLiYiMiYaLhoOFiYiAgYGCen59eIB4eHp+c3JweXVvcHFsaWttbnRpbWFqa3JubWhsbHBwb3F1cGtycnZub2tsYWZmZWRjXWJhXmJhXV1bWl1aXGFaYmZiXmFeaGBpYV9pZ2JhZGZiX2RfZGNdYF5hWlpjXV1bXWFhYF1dXVldX19hXWNlY2daaGBhYGBfYmdhYV5gWFhgWF9dV1JeWF9eYWBlZ2xobmpnbGx1b2x0e3x6fXx9gH+ChoaEhIKFg4OKhYaFhIOMiYWLhoiJj4mIjo6Lio2TjYuNkJGNjouOjYyNjI2MkZGNi4qJiJCRiY+PkI2OjY+LiYyKjIuJjYSJh4mJh4OGhoiHi4aHhol/gIaDgoGAgH1/enp6e3xzc3p3dHZyeXNyb3Fyc3RucG14cHNzdXh4eXZwcnFvc2dvbG9ma21saWFlZWVkZ1llYlddY19iXmdkYmNjX2JhZmdnaWFkaWdmXGdmXGdmYWhgYF5fXmJdXl1bW19aXF5eYl5gXF9jYmFkYF9daGRnZWJnZF1lXmNcX2JoXlxfYGlmZWZgbHlvcHFsdXVydHt4eoF4fn+AfYKAg4WBgYSJhYeOjImBiIaEio2LjYuOiIyPio6Pj5GMjI2MkoqMkI2OjI+SkZCQkJCOjZOLjpCQkY6RjZCNjpCOkI6Qj4yNjI2Pi4yFjoeLiYuFhoOLiYKJioeNg4aIgoaFgomEgX5/gHp+f3yDeXd2eXt0dX15dHV3e3d5enR1eHp2eXh3dG9wbmtpb2ttbHRta2dsZmlnaGdnZ2dlXmllZGNuY2NvaWtpZmtlbG9ma2hkZWpramRnaGNpZmVnXGJfYVlhXFZdXl1fY2VdYWBiXmBdYGVeYWJeXmdiZmRnZGlmZGZnamlycGtpcHRzdndycXd5fnl9gX6Cf3yEh4eFiYaHg4eEh4eMhY6IiI2MiI6HjIqPjY2OiY+Ok5CNk5GPkY6QjpKTkZKVlJGTkpSQk4+UkZOQkZCNkZKPkZGRio2Kjo+LkI2MipKQioqKiYyOiYuQioqFj4mIio6IiIiFjoiFioaJh4SAhYWCf4SCf4KBgn9+f3t7gXt5fXh5enR6enV3dXpvc3ZzbnZwdnRyc3Bwb3BtZ2ptZmZqYmlla2Zma2VpbGpnam1qa21wbG1samhnb21ta2ttamVnZmRlXl9aX2BeY1peYGFfZWJiYGFiY19cY2RgXWRlZGpkaWloaWhrbXFqcXd0c3B2dHtxeHd5eIF+goGDf4GFiIeEiIWIioeJi42Nj4uJiY2MjI2Mio2Rj4qRlZSPlZSPlJKXlI+Tk5STlpCMkpWSlJqTlpaVlJOVk5OSkZCRj5WUlY+Sj4+Wj5CQjo2Oj5CSjo2KkY2OjI6QiouOio6Fi4mKjo2MiZCMiYyHio6HhIuFg4qGhYSEhH18gH5+f3x4fnt8gXt/fHt4eXV6eHV1eHhwd3N0dHJybmlycW1oa21qaGxuam1rb2lnbmtvaW9ocm5rbW90cnBtbm1rb2ZnZWZpa2VeY15fYWBaX15jXWFfYFxdZ11fXGBfX2RpYmVnbG1pbWtucHlwdXpyeXl3d3t3fnp2eXt5foGDgoWJg4eMhoWLiIyGiY2LiY+OiIuLi4+Rio6LkJCOjpePj46Rj5SQlpWPkpaWlpSSm5KUlpeTkJiWlZWUk42Vl5aTlZOSlZGQj5SQkpGOlIuajo6PjJCOj4ySjo2Pio+QiJGOjoyMjY+NjomJjY2MhYmIh4yNhYuIh4eEiYKFiIOBgYR9g318gXl9f4V+gn5+fXt5fHt5e356fXl5d3N1d3RzbnFubXFubW9ubHJvcXFua3R5cXR0cXN0b3V1cXZ0bGxtb29ka2JkX2FcYWFhYFtjXmVdW2FgX1xcVV1dXGZmYWZoaW9sbHZxbnVzdHt9eXp4fXd8gHh/f32BgoeGg4SJjIeLh46Ni4qHjI+NkI6XjJCPjpCTkZSVlZKPkZSUlpaSmJCTlZKZmZOXlpeYlpWXmZWWmJeblpeamJaXlZOVlZiPlJKTk5OSkpKUmZGQlJKQkZCPjo+Qjo2QipGSko6Sj4yPko2TjY2MjoyKjI2Ojo2PjYqMi4iPjIuHiY6IjYeGh4OEgH6CgoCBgYJ5fnqCf4CBgYCAfXx/eXx0e3V0dXZ0b3RxbHJzcnFyb3NsdXZ2c3Z2eXd6e3d6dXh3c3FvcnBta2NqY2RoaGBgXmBkXmZgYmJgXWBbXFtcXGhmYmVpZm1vcnNycnN3end+e3yBe398fn19e4SBi4OIg4uLiYuNjZCQjI+NkY+TlY6SkJOPk5SVlpGWkZKUlJSUkZSYl5OVmJaWmpGZl5aUmJWbnpaYl5qWlpeak5WXmZSVlpSUmJSXmJCOlpSXlZKUkpKQlJGTkZCSlI6RkI2Wl5KUkZGSkYyTi5KPkI+TkZOOkYqRjYyRkI2QjY6Oi4+KioiIkIuMj4qHhYiHhIOCg4KIgIaHfoSCfIOAhHyBgXh7enh7f3R6bG9wcHRweHh2c3p7fnZ4fH18gIJ9fYF8e3h1b3Rwbm5uaW5paGJmZWVlYWVgYV1iYVtbZGFmYGJkYmZubnRscXF0eHh5d355fnp3gIV2fn2BgoOAh4mJiIyMjpGRj5CSj5OOko+Wj5GWk5KXlpSZlJSVmJaYmpecmpmTk5mYl5iWmJmemJ6fmpmZmpabmpeYnJmbmpyemZ+alpabnZaWlpiVnJiWlpaSlJOVlJaUlZKTkpSRlZaVkpaUkJWWl5KQlZSTjJWRkZOUlJOQkpKSk5GTk46UlZSWlJWVkpSTkJOQjJCNjI2KiYuHjYmJh4SFhIaChoKFhYuFgH9/g359fn19dHl8fX15fn6CgXyBhH+Bf4SHgn5/gn94e3t6d3dybXFsb29sbGtuYGNhY2NjX15ZXl1gaGRqZWd1a25xdnd2enp+eX58fX5/en9+gYSFhoiMjImPjY2OkZSSjpOVlJSXlJKSlZiXlZGWlpSZkpqTlpWXl5iclpWZmZqWmJmYlpucm5uYnZqcnZ2empqgm6GZnZ6bm56Zm5ybmZyemZmZnJ2amZaZl52YlJeZl5WSm5WUlpWWm5mXmJaTlpSUk5WVlZeWlpOak5aVlZWUkpWVlZeWmpWUmZWWlZiXl5WWlZWWlJGVlJGWlZCOkpORi46OjZGLjYqLi4mLi4mJh4qIhoCGfoSBgIKGhoiMhoWFioaFhYSGhH+DgYSCfHt0dnd2dXdtb2tubHJqaGdkZ2RgZGVna2BnbW9xcnR0eXt8gH1/f39/en5+e4B/gX6GiYmKjpaPk5aUlJeZkZeXmJWYmJWalZeSlJSYl5yem5mZlpmbl5ucmZmbmZ+dnZ2cnZydnpmcnqKaoZ2hm5udo5+goKKcnp6goZ2doaCcoKCfmpydoZ+bmJianJuVmZeZmZeZk5ick5iUmZqblJeYkpyTlJmWlpuYl5qYmZeWmZuemZiVmp2VmZmXnJmbmZmZmp2anZ+YmZqal5mWlpOVmZaalJaZlZuTlZKTlJiUk5GQjo2Pi5CFiIuFioqIh4mHjYaJjIiGg4eChoKCgH6Cf313eX90fXd4c3F0a29rb25rcHNobXdsdHB0dHx9en6Bf4GFgH2HgoWDhYN9gYODkZOVlZeXmJWXlZeWkZmempmbm5ycnpyanZeYnpifmpmcnZ6bnp2cnZ2ZnaCcnp+hoaSgoJyfo52iop+inKGln6Kmn56foJqln6SgnJ+gnqGcnqOfnJ+inJubmp+ZnJubmZidnZacm5abnJuanJiXm5qXm5ugnZeam5icmpudnJianZuenpubn56aoJyen56ampqgnZueoJ+gnp6inZ2ZopiZnJ+bnJyhn5+emJual5uXl5mVlZWWk46PkIuLjZGTk4uNjI2Oj4+Ki4aEiYeIgoCAf3x7fnp6e3h6fXR0eHp4f3l1dnt1en9+en1/gYaAhoKGiYeDhoGDhYKBhIWHh5WZlZWYm5eem5qcm56cn5+enJyenpydnaCem5+cn6Chn6CenpucoaGepZ+ln6Ghn6Cgo6Cio6Ghn6KfpaSioaSgn6GfpJ+io6OgoZ+in6KhoaCjnqCjnqGfnJ+fnKCenZ2fnpman5ydoJybm56ZopuenZ2coJ+bnqCfoZ+fnJ6hoJ2go52goKGcpqCjoqCopKSjoaekpqKhoaKgoaSnpKGgqKSnop6joaWfoqCjo6Wgo6SinpucnJacl5eZlJOQjpGTkZGNk4mMj4yJjY2JiouMhoKFgn6Mgn6Gg4R8fYR/fIJ+gH+FfoKAhIV+hYaGgIOEiIKGhoWDiIyPipGNkpWYn5ydoZ6ioKSjnqCjo6GioJ+doKSho6GhpKGfqaajn6Kin6Cen6OioqChoaepop+loqafo6OipKCfqKSmpaWmoKGjqKagoaWgoqWlo6ajoqKkoqOio52jn5+koaCho6KfpJ6bnqOnn5+aoaGhnp+foJ6en52eo6CgoaGfpaKhpaCin6OipqKjpqWopqSmpaKop6apqaalqKWnqammpqWmqqmqqaiqraOoqKWnp6impaWlqqSmoqCgoaScm5mWmJWSj5KOkpSTj5GQjZGOjpGRjIuOjY2KgoiLiImIioWJiIeBioeIiYiHiIuMiYmLhoqKiIaJiYaMjYyPi5CYmZyeoqKloaSipKSkqKipqKalp6impKWopaanqaSopaSnpqqmpaWlqaWopaWlo6iiqKSppqilo6eqp6SipKWjp6ihpqWjpqKkpamlpaalo6WmpqKkpaSioqOnoKeio6CmpaOmp6Cko6Sjp6KipKCipaSjoKCjp6SgpaKkoqOgo6aioaOkqaylpqeoq6WnqKeqqampqKqpq6ysqaqtqa6urLCur7GsqK+sqqqrsLGsr7CusKyrrKuoraqsqaippqaioZ6amp2UlZKXkpGSk5KQj5OQjJKMjZCQjpKOj4yIjo2JiouQjo2LjI2Hj4SNiouJj4iKjYuKj5SVkpKYmpudnaGnpKasqqmuqaqtqKmpqqiqp6Wqq6iopKmnraWlp6ioqq2qq6iqpaiqpaWpqaSipqikqKapqqqprKmorKqrpaWnq6moqaunqKanqKmqqairqaKjrKeqqKmmqKKipKmno6imqaekqKOno6empqShpKajpqikpaekpKSkpqaopKajqKiopqiqqqmnqK6krainq62oq6+ura2xra6wq7GssrSrr6y0srGys7Gysq+yr7G0sbO0sbCwrrOtrq6vq6ysr6mopaijnZ+cm5mYko+VkZGTkZKVkJKWkJCOi46Si5CMlI2PiomOj46QkJSNkYuQj4+OkYyTmJmdnqCfpqSkpKaqp6eusK+rrbCxrbKrrKysra2pra6srKysq6utq6+qq6qsrKmtqaysrKmqrKatraqprKyqpq2pq6ytq6msqq6mqq2qrKqqqqyrpqepqKelp62qqKmoqampqKaoraimramkqaijqKimqKajqKulp6eloairpqiorKqkpammqqeoqq2qqKitqaqrrqutrLCvrqyqrq6xrbSssrCwsbGtsbK1sraws7C4s7G1tLO0tLO4srW3s7O1tLO5sbK0s7Sys7CwtLCwsainqqSio56bm5ual5eUmZOYlJOSl5KSlo6VlJeUlI6Qko+SkZGSk4+TlZSZnJ2eoaSjpqmqqamqqq2rr62rr7KwtbK0srOxs7WysbCzrrGur62tsautqq2uraiur6+urayusa6vr62wrKiqsaytqqutqa2tq6ysqqupq6upqqurqayorKyuqaqtqqupq6unq6myqa6rqaqrpqeqqqmrqKytqKerq6iqqKapqamqrKisrK2trKyvq62sq7Crq6irr62srqyysLCvr6+yr7KxsLKzsbOvs7Gxs7e1uLS3tbSytba5tLW1tby7uLi4tre7ubi4uLS6t7y4tri1tba1trWxtLSxr6uwq6qlo6Kjn52gnZqZmZWTmpSZn5eZm5aYm5aYm5idnaOgoaWoqqmmraytr7CxsLGys7KxtLWzs7e5ubm3tLe4tLW0srWxsbOvsLGusbKytLKssrCrr7Gwr7OwsKuusa+vr6+xsa2trq6vr62vr62tq62tqqywrqurrqysq6qtq66xraytq6uqrKytqKqsqqutqauoqKyvqKupq6qtq6muq6yuqqqsrK6rqqqsq6uvra6xra6urq+vr7KsrLCtsK+ys7K0rrW0r7GytLKztLGztLW2trK2uLW5t7i3ubq4ube7vb27vbu4vLu6ur+9vsC5ur27vby8ura8vLq4t7W4uLS4uLSxrbCtr66nq6isqKapo6epqKapqqyoqayrrbCtsrKysLK3uLe3tLu4uLi0uLa3tbe4uLe6urm5vLi3ubW4uLi2t7i4trWzsrW1tLW0tLKytLGvs7KxtbOys7C0sa20sLCys6+0sa6vr7Oyrq+urbCtrrCssLCxrK6srrCss66vrLCvrq2ura+vsK2tra6trK2vsK2wq62xsq+tsLCtr62xr7CusK6xqq2ysa6usK+yrbWwsbOusrKxtLSvtLe1traztLO4tba1tre4t7m5urq2u7q4u7u6ur68vb24wLy7vb+/vr+8vby+vL2+wL7AwL7DwMC/wr+9wcC/wL3AvL29ucC5ura8uLm5trW2t7a5uLa4t7W3urS0tbe5uru5vb26vbi9v7u/vLy+u7y5u768u7y4v768vL29vLu5u7m7u7q5vLe2tbeytLe4tbext7W3trizsq+ys7C0tbexsbOwtq+ysbOusbCvs7GxsrKwsrG0sbCtrq6wsLCwsa6vsK+xsrGxr7CwqrKwrrGws66yrLCwsLKvsa6xrayvsq+usLGxr7Ctr7GysLOwtLOusrOztrK2sbWxtLKzs7i1tbO5urm5tre3tLu8vrm2urq7u7y7u7u8vr67wb29vbvCvsLAwL7Bw8HCwcPAv8HBwsTEwsPCx8W/xsPCwsTEwcTCxsTBw8K/vsLBwsHDwb7Cvb/AvsLCvb/AwcDAv8PAxMPBu7/BwsTDwLzBv8C+wsDFv8DAvL+8wb27u72/u768vLm7uLi9t7u2tra5s7m5tba0tby0ureztbWxs7a2tba3sba0tbWxtLOztbWys7KztbCztLOxtLKwsbSysbK1s6+xr66vs66ysrGyr7CxsbGvrrKzsa6yr7Gxr7GwsrOxsLCxs7K0srOytrS2rrO0tLezt7a0t7ezsre1tri1tre5uri2uby5uLq7vru8vLy8vLi7vLu8v8DBvMPCwMHAwcPCw8PAxMW/xMXHwsbGxMTFxcXIxsPExMzGycjFxsfIxsnKyMfEx8bHxsbGyMTGyMrIxsbHx8XIxMTGxsPKxMfHxcTBxsXGxMfBxMLCwsTCv8DFw7/CxMLDwb7AwcC/vb2+vrm/vru5vL28ure5uLq5uLq3tbi7tbm4tbe1tbW2trS2tLS2tbG1tLW2t7izsbaxs7KytbSysrOxs7KztrW0tLSzsq2xsbazs7O2s7Sytbexs7S2tLa0s7SxsbaxsbO2s7a1s7S3t7W0tbW0tLGzs7a2t7m7t7y2tLi0uLa3ubu8uLi6vrq6ubu+vcC5vL67vsDAvr+/w8XBwcTDwcLBwsPCxsbDxsfGxMbGysfExcbKyMfIx8rHy8jKysjIyczLy8nKysrMy8rOy8zLzsrHzMvMysvLy8vKycXJyMnHxsnIx8fGx8nFyMnGx8XFxsPEwcLDxcTDwcXGwsDCv8LAwMC/vsC8vb27vLq8vLi8u7m5v7q4uLu4uLi1urq3t7i3t7i1t7q5t7a3u7e4uLi2t7W4tbe3trSyt7W0sLKztLS4tbG5t7i2tLW1t7S0tbK2s7K3sLGys7S0tLa0tLm5u7e1t7W1ubiztLa3t7m6t7i3vbq4uLu5t7u7ubm7vbq4vry5u7q5v7u9u7+9vsDCwL29wb3AwMHCxsPCxsLCx8TFxcfIyMfIxsnFyMjFxsrJxcnIyMfMzMrLzMvNys3Jzc7Ny8zKzMvNyszLzczPzs3JzsnKzMzMycvMzMzMzcvMzMzIycrHycfJyMfIxsTFxcjDw8TFxMfGw8TCwcHAxMPAwby9vsC/wL6/vLy7vL22ub68vL26t7i7ubi6vrq5t7u6t7i5vru0t7iztra6uLe4tri1tri4tLeyt7i2uLWzs7W4t7e4t7a1trS0trK5tra2uLm3uLq4t7K0trW4trS2tbO4t7e1t7m3uLe4uru4ure5vbm4vLu3vbm5vL27vL+/vL7AvL++vb+9wb/AwMDEwcLCxsTCxMXFxcTGxMXDxMTCxcjGxsjHyMbIy8rKycbJycnNy9DNyM3Mzc3NzczMzs3Ry87LzNDPzs7My9DRzMvMzc7O0c3NzsrKzczMyczJzMnKxsrKy8vFyMjCxcPGxMPFxsnExMPEwcDFwsHDwcTAwcPCv7+/wLvEwMK/vr68vLq/tcG6vLu7vrq9vL+7u7i4uLq4ur29uri6urm4u7e6ube5ubm6ubS6tbi6u7q7uLW5t7q8u7a7uLi4uLWytra7uba6trS7tra8uLm6s7e4ubu7ubm4ubq7ubq6vLm7u726vLy8vbm8vLu9v76/wcC8vL2/wMG+wcHBwsLCwsDEw8LGxMHEw8TCwsjHx8TEw8XGycbIyMnKysjMy8rLzcrJysvJy87Lzc3Mzc/MzszOys7Oy9DOy87Kz87LysrOzs7Lz8vMzczNyMvMysvKycnMx8rHyMnIysrIxsnDxsjEysTGwsXFw8TFxMTAxMHCwcDBwcDAwr7DwcLAwLy+vL6+v728v72/u7m6u7q6vLu/vLy8uru3ubu8ub27u7e9vri8ury6tri6urm7ubq7uba3uLq4ura4ubi7vLy4urm4uLW5ube4ubm5urm4t7y4u7u7vb65tr67vbm/u7+9u7u7vr3Av76/wMC/vcDAusDCv76/vr/CwL7CxcHIwcPEw8bCxsPGxcHGxMnHxsTGycjHycjKzMrJycfLzsnHysrMzMnLys3LzczQyM3Mzc3R0MzNzs7Q0MrM0s3Ky8vNz83MzM7NysvLzs3OysrPzMzNzsvMysrIxcfJxsfExMfHyMbGxcjGxcfExMTDw8LFwcXBwsLCwcLBv7+/wMDCwMC8wb+8vby9v7u/vb++v7m7ur+7vL2+v728vLy6u7u7vL29uru7vby8wMG5uby5vL+7vry6srq5urq9uLi9vLm8t7i6vbe7uri6uru/ubu6v7y+vL25ury9vL29vL2/v73Av72/vbvCv7++wMC9wcLAwMDAv8TAv8HBwsTBwsPFxcPDxsjDxMPCyMTIyMfIxcfGyMfHyMfGzMfKycnJy83Hxs7JycjJzM3KzczOzcvNy87Ry8nOz8zPzMrOys/PzM3NzMzLzs3OzMrLy8nLzcnMysfIysbJysfJxcnHycbHx8jIx8bGycTIxMbDx8TEwMTCw8TCxMXGwsfCwb+/v8TCwr3CwcHBwr67wMHAvb3Av729vb/AvLq6v8G8vL7Av7u/urq9vLq6wL25vcC9v729ub6+vLu7uru+vL26usC9u7u5vb+7v7u/wLq8vr68vrq+vL68wL7Bvbu+vb3CvrzBvsC8wMG8w8HCwL7Bwr+/wMG/wsS+wcPCxMG/wsXEw8XExMjGxsPCycjGy8rExcjKxsXHy8bIyMnHy8nHzMrJycfKz8vHzMvIzsnKzc/Ox8zNztDLysrLzs3NzM7MzcrMy8zJy83Jys3Myc7Ky8nLx8zLysrKxcnLy8nKxMrHysfGysfGxcXAycLFw8XCxsXBxcXBwsPAxMTCxMTDwsDAw8XDxMTAxMDAwr6/wsC+wcHAvb++v8DBv8HAur6/wcG/wL3AvcC7v7+9u7zAv8C+v8G/wLi7vrm9vru/vr69vsG/vr69vbq7wLq/wcG7vb++vr7Bv7+/wb+9u76+wMLAw8TAv8C/vcLCwcHCw8PDxsG/wcHAwsfBwcLFx8XExMPDycfGxcXGysXEx8bGw8bGycjGxcjGysfJycnKzMzJyMbIyMrMycXJys3IycrJysrIyMvLzcjJyMzMy8zIx8vLzcnKyMnJyMvKx8fLycrHx8jKyMvJycjIx8fHxcTFx8rFw8fFw8TGx8fGxsrCycnEwsfFxMTBwcbGxcLDwsPDw8LAwMPCxMS/wMLBw8XDwL/Avr+/v8K/w8DBxMLBv8HEwrvCv7/BvcHAvr7Awb/BwcHBwb2/wMG/wL7Bwr/Avb/CwMHAvr+9vsK+wL+/wsC/xL3EwcO+w8C/wb7DwsG/wcLExcLCwcDBwsHBwcXFxcPDxMTDw8TExcW/w8HJv8bFwsbCw8PJxcTKx8bJxsXEx8jJxsbDx8nIyMjIyMfFy8XDxsjMysnKysrKyMrIyMjLzcrJys3MycnKycrMyMvMzMvLycfLysjIycnNx8nEx8bHysbIyMnIxcfGyMbLycfIxMbEx8PGyMLHyMbDwsXFwsLEw8LEw8XExsPExsDCwsfFw8HFwcS/v8HCwMPCxcLFw8HAyMO8xcDAvsDAw8HCwMS+wMDBwcDEwr+9wsO9v8DBwcDAxMDCvMTCv7/Bw77Dvr7CvsHCwcDAv8HDwMG/wsG/v8PEwr+/wL/ExMfCxcbAw8HCxcXCwsTBxsPCwcPDwsLCxMPGwMLFw8TFw8jGxsbGxMbGxMPExcbJxMXDxcfHxsfGyMfGyMbHxcXHxsPHyMbHyMrHxsfHxsbHyMfJysjGxsnIyMfIxcjFxcfIx8jJxsvJxsjLxMrIxcrJxsXIxsfKx8rHyMnHxsTFxMfJxMTHxcbFxMnFx8bFxcTFxMfHxsLDw8PExMXCxMHDxMTExcbHxcTCxMPFwsXFwsLExMPExsHAxMHBx8G/xMHEv8TDw8TBxL/CxMTDwsC9wsHBxcHCxcPCxcPBw8DEwL/DwsDDw8LAxsTCwsHBwMDDwcS/wsLAwcfDwMXCw8HCwcHEv8PDv8DEwcPAwsLDxMXDwcXDwMnEwsTBxsLFxcjFw8LFxcXIx8bHxcbHxcTCxMPFxsLIw8fGw8THxsPFysTExcbKxMrIyMLIxsbDxcbHwsfGycnFycXHxcXExsbFxcTIxMPHx8fHxMfGyMjIxsbHxMnGxcnEw8jEyMTHxsXDxsbGzMLFwsTFxcTGw8XGxsTExMfCyMfGwcfDw8XFxcPGycPEx8TDxMPEw8LExcDDxcHEwsPDwsTDxsPCwsPHxMTExMbCw8bBxMbGxMXBxsPCw8HGw8LGwcDFwsXGxcTBw8TExMPDx8bExcTFwcXFxMPDxcLCxcPFwsTGxcLHxMXCxMTFw8TEw8bDx8bFxMjDxcXGwcPCxcbHwcLExcbIxMXExMbDycXGw8bGxcTDw8TFxsXIxcPFxsXGwsjFxcfExcTDxcXEx8nHw8XFyMLHwsTExcHFxsfGxMTEw8HExMXGxcjHxcfGx8LFwsPDyMLGxcTFwsLFw8bFw8XDxsXGxcbEyMM=`},{size:s1,lo:c1,hi:l1,panels:u1}=o1,[d1,f1,p1]=s1,m1=/* @__PURE__ */ new WeakMap;function h1(){let e=d1*f1*p1,t=new Uint16Array(e*12);for(let n=0;n<e;n++)for(let r=0;r<9;r++)t[4*(n+(r>>2)*e)+(r&3)]=en.toHalfFloat(o1.sh[n][r]);let n=new gt(t,d1,f1,3*p1);return n.type=rn,n.minFilter=n.magFilter=gr,n.needsUpdate=!0,n}function g1(e){let t=N(...l1).sub(N(...c1)),n=x.sub(N(...c1)).div(t).clamp().mul(N(d1-1,f1-1,p1-1)).add(.5).div(N(d1,f1,3*p1)).toVar(),r=t=>l(e,n.add(N(0,0,t/3))).level(0),{x:i,y:a,z:o}=h,s=r(0).dot(rt(1,i,a,o)),c=r(1).dot(rt(i.mul(a),a.mul(o),o.mul(i),i.mul(i).sub(o.mul(o))));return s.add(c).add(r(2).r.mul(a.mul(a).mul(3).sub(1))).max(0)}var _1=class extends at{setup({scene:e,context:t}){let r=n.negate().reflect(f),i=s.mul(s).mix(r,f).normalize().transformDirection(te),a=c(e.environment,i,s),o=O(g1(m1.get(e.environment)));t.radiance.addAssign(a.mul(dt)),t.iblIrradiance.addAssign(N(o.mul(Math.PI).mul(dt)))}};function e0(e){return m1.has(e.scene?.environment)?new _1:A.prototype.setupEnvironment.call(this,e)}function t0(e){let t=atob(o1.env),n=new Uint16Array(4*t.length),r=en.toHalfFloat(1);for(let e=0;e<t.length;e++){let i=en.toHalfFloat(o1.peak*(t.charCodeAt(e)/255)**2);n[4*e]=n[4*e+1]=n[4*e+2]=i,n[4*e+3]=r}let i=new tr(n,o1.width,o1.width/2,_r,rn);i.mapping=303,i.minFilter=i.magFilter=gr,i.needsUpdate=!0;let a=new ne(e);try{return a.fromEquirectangular(i)}finally{a.dispose(),i.dispose()}}function n0(e){for(let[t,n,r,i,a,o]of u1){let s=new hn(0xffffff,o,i,a);s.name=t,s.position.fromArray(n),s.lookAt(...r),e.add(s)}let t=e.getObjectByName(`Key`),n=new ht(0xffffff,0,4.5,.77);return n.name=`Key visibility`,n.position.copy(t.position),n.target.position.set(0,1.02,.49),e.add(n.target),n.updateMatrixWorld(),n.target.updateMatrixWorld(),{key:t,shadow:n}}var r0=e=>e<.0031308?12.92*e:1.055*e**(1/2.4)-.055,i0=e=>Math.max(0,Math.min(1,e)),a0=(e,t,n)=>{let r=i0((n-e)/(t-e));return r*r*(3-2*r)},o0=(e,t,n)=>e.map((e,r)=>e+(t[r]-e)*n),{sin:s0,cos:c0}=Math;function l0(e){let t=/* @__PURE__ */ new Uint8Array(184320);for(let n=0;n<46080;n++){let r=n%384,i=Math.floor(n/384),a=r<192?-1:1,o=(r%192+.5)/192,s=a*39*(o-.5),c=30*(.5-(i+.5)/120)+.14*s*a,l=Math.hypot(s,c),u=Math.atan2(c,s);if(t[n*4+3]=255,l>9.6){t.set([36,27,27],4*n);continue}let d=(l-4.37)/5.09,f=u+.019*s0(u*14+3.2*d)+.009*c0(u*27+1.7*d),p=.11*s0(62*f+2.3*d)+.085*c0(97*f-2.9*d)+.072*s0(145*f+3*d)+.06*c0(25*f+5*d),m=.052*s0(52*f)+.067*c0(21*f)+.039*s0(15*u),h=!e&&a>0,g=o0(h?[.026,.047,.064]:[.064,.018,.004],h?[.195,.323,.436]:[.358,.135,.028],a0(-.26,.52,d+m));g=o0(g,h?[.412,.508,.56]:[.553,.268,.084],a0(.32,.83,d+m));let _=(.32+.74*a0(5.5,-4,c))*(1+p+.07*c0(u*14+l*4)+.047*s0(u*256+l*9))*(1-.62*a0(3,8,c));g=g.map(e=>e*_*.93),g=o0(g,[.009,.009,.01],a0(.64,1,d+.36*m)),g=o0(g,[.0025,.003,.004],a0(4.99,4.32,l-.07*s0(u*43)));let v=.4*c0(34*f+.31*s0(l*2.4))+.36*c0(63*f+.79*c0(27*u)+.35*l)+.24*s0(102*f-l),y=a0(1.75,-5.55,c),b=a0(4.1,5.85,l+v*.44)*a0(8.96,6.4,l+v*.57),x=(1+.28*v+.092*c0(l*5.3+v*2.6))*(.7+y*.6),S=h?[.155,.145,.131]:[.135,.059,.018];g=g.map((e,t)=>e*(.94+.095*y)+S[t]*x*b),g=o0(g,[.004,.0045,.005],a0(4.9,4.1,l)),g=o0(g,[.018,.011,.011],a0(8.59,9.37,l)),e&&(g=o0(g,g.map((e,t)=>e*[.29,.31,.43][t]),a0(3.9,5,l)));for(let e=0;e<3;e++)t[4*n+e]=Math.round(255*r0(i0(g[e])))}let n=new tr(t,384,120,_r);return n.colorSpace=on,n.generateMipmaps=!0,n.minFilter=ur,n.magFilter=gr,n.needsUpdate=!0,n}function u0(e,t){let r=A.prototype.setupLightingModel;e.setupLightingModel=function(e){let i=r.call(this,e),a=i.directRectArea;return i.directRectArea=function(e,r){let i=e.lightNode.light.name===`Key`,o=N(0).toVar(),s=N(0).toVar();a.call(this,{...e,reflectedLight:{directSpecular:o,directDiffuse:s}},r);let c=e.lightPosition.add(e.halfHeight.mul(.39)).sub(pt).normalize(),l=n.negate().reflect(f),u=c.dot(l).max(0).pow(69),d=i?u.mul(5.85).add(.049):u.mul(.69).add(.055);e.reflectedLight.directSpecular.addAssign(o.mul(d).mul(t.mul(.45).add(.55))),e.reflectedLight.directDiffuse.addAssign(s.mul(t.mul(.41).add(.59)))},i}}function d0(e,t){let{position:n,uv:r,normal:i}=e.attributes;if(n?.count!==2050||r?.count!==n.count||i?.count!==n.count)return;let a=new Float32Array(3*n.count),o=[0,0];for(let e=0;e<n.count;e++){let i=+(t*n.getX(e)>0),s=2*r.getX(e)-i,c=r.getY(e);if(!(s>=0&&s<=1&&c>=0&&c<=1))return;o[i]++,a[3*e]=(s-.5)*39,a[3*e+1]=(.5-c)*30+.14*a[3*e],a[3*e+2]=i}if(o[0]===o[1])return new z(a,3)}function f0(e,t){let n=e.geometry,{position:r,uv:i}=n.attributes;if(r?.count!==4692||i?.count!==r.count||!n.morphTargetsRelative)return;let a=new Float32Array(2*r.count),o=[/* @__PURE__ */ new Map,/* @__PURE__ */ new Map];for(let e=0;e<r.count;e++){let n=t*r.getX(e),i=o[+(n>0)],a=Math.round(Math.abs(n)*1e5);i.has(a)||i.set(a,[]),i.get(a).push(e)}let s=[];for(let[t,i]of o.entries()){let o=t?`blinkLeft`:`blinkRight`,c=n.morphAttributes.position?.[e.morphTargetDictionary?.[o]];if(i.size!==69||c?.count!==r.count)return;let l=[];for(let e of i.values()){if(e.length!==34)return;e.sort((e,t)=>r.getY(e)-r.getY(t));let t=e[17],n=r.getY(t),i=n===r.getY(e[16]);for(let[t,n]of e.entries()){let e=t<17?16-t:t-17;a[2*n]=e/16,a[2*n+1]=i&&e===0?.5:Number(t>=17)}l.push({x:Math.abs(r.getX(t)),y:n,closed:n+c.getY(t)})}s.push(l.sort((e,t)=>e.x-t.x))}return{edge:new z(a,2),contours:s}}function p0(e){let t=/* @__PURE__ */ new Uint8Array(1024),n=Math.min(...e.map(e=>e[0].x)),r=Math.max(...e.map(e=>e.at(-1).x))-n,i=e.flat().flatMap(e=>[e.y,e.closed]),a=Math.min(...i),o=Math.max(...i)-a;if(!(r>0&&o>0))return;for(let[i,s]of e.entries()){let e=1;for(let c=0;c<256;c++){let l=n+r*c/255;for(;e<s.length-1&&l>s[e].x;)e++;let u=s[e-1],d=s[e],f=i0((l-u.x)/(d.x-u.x)),p=(e,t)=>Math.round(255*(e+f*(t-e)-a)/o);t[4*c+2*i]=p(u.y,d.y),t[4*c+2*i+1]=p(u.closed,d.closed)}}let s=new tr(t,256,1);return s.minFilter=s.magFilter=gr,s.needsUpdate=!0,{map:s,minX:n,span:r,minY:a,range:o}}function m0(e,t){let n=e.material;e.geometry.setAttribute(`fromLidEdge`,t);let r=ee(`fromLidEdge`,`vec2`),i=o(.009,.117,r.x),a=new A({name:`Lid edge`,map:n.map,side:n.side,ior:1.43});a.setupEnvironment=e0,a.receivedShadowNode=le(([e])=>e.mul(.58).add(.42));let s=tt(n.map,j()).rgb.mul(N(1.065,1.107,1.146)),c=N(.011,.007,.006),l=y(s,N(.31,.251,.193),.09).mul(y(M(.764),M(.705),r.y)),u=o(0,.17,r.x).mul(o(.17,.41,r.x).oneMinus()).mul(.022),d=y(M(.58),M(.97),o(.03,.23,r.x)),f=y(M(1),M(.57),o(.24,.96,r.x));a.colorNode=y(c,l.mul(f).mul(d),i).add(N(1,.89,.76).mul(u)),a.roughnessNode=y(M(.25),M(.438),i),e.material=a,n.dispose()}function h0(e,t,n,r=!1){let i=e.getObjectByName(`Eyes`),a=e.getObjectByName(`Eyelids`);if(!i?.isMesh||!a?.isMesh||!a.material?.map||!a.morphTargetInfluences)return;let s=n?-1:1,c=d0(i.geometry,s),l=f0(a,s);if(!c||!l)return;let u=p0(l.contours);if(!u)return;let d=i.geometry.attributes.normal,f=11.38;for(let e=0;e<d.count;e++){let t=(2*c.getZ(e)-1)*c.getX(e),n=c.getY(e),r=Math.sqrt(Math.max(.16*f*f,f*f-t*t-n*n)),i=Math.hypot(t,n,r);d.setXYZ(e,s*t/i,n/i,s*r/i)}d.needsUpdate=!0,i.geometry.setAttribute(`irisLocal`,c);let m=g(t.getWorldPosition(new U)),h=m.value.y,_=g(new U),v=g(new U),b=g(new U),S=g(new V),C=new I,w=i.material,T=l0(r),E=new A({name:`Eyes`,map:T,ior:1.376,side:w.side}),D=j(),O=ee(`irisLocal`,`vec3`),k=O.z,te=k.mul(2).sub(1),ne=O.x,re=O.y,ie=st(ne,re).length(),ae=o(4,11.5,ie).oneMinus().mul(2.85),oe=x.sub(fe).normalize().refract(p,1/1.376),se=ae.div(oe.dot(b).negate().max(.35)),ce=oe.dot(_).mul(te).mul(se),ue=oe.dot(v).mul(se),de=st(ce.div(78),ce.mul(.14).sub(ue).div(30)),pe=tt(T,D.add(de)).rgb,me=x.sub(m),he=me.dot(_).abs().sub(u.minX).div(u.span),ge=u.map.image.width,_e=he.mul(ge-1).add(.5).div(ge),et=tt(u.map,st(_e,.5)),nt=y(et.rg,et.ba,k),rt=y(S.x,S.y,k),it=y(nt.x,nt.y,rt).mul(u.range).add(u.minY-h).sub(me.dot(v)).mul(1e3/1.15),at=M(7.56).sub(it),ot=o(.4,8.1,at).oneMinus(),ct=o(.65,6.2,re.negate()),lt=o(1.2,5.2,ie).mul(o(7.8,9.2,ie).oneMinus()),ut=o(-4.9,6.4,at),dt=o(7.3,9.6,ie),ft=ut.mul(-.64).add(1.19).mul(dt.mul(-.41).add(1));E.colorNode=pe.mul(ot.mul(.26).add(.74)).mul(ft).mul(r?N(1,.91,.87):y(N(.988,.93,.93),N(.67,.79,.91),k));let pt=r?N(.019,.005,.002):y(N(.035,.011,.002),N(.035,.063,.081),k);E.colorNode=E.colorNode.add(pt.mul(lt).mul(ct.mul(.75).add(.17))),E.colorNode=E.colorNode.add(N(.01,.012,.014).mul(o(3.9,4.8,ie).oneMinus()).mul(ut)),E.specularIntensity=1.39,E.roughness=.133,u0(E,ot),E.receivedShadowNode=le(([e])=>e.mul(.24).add(.76)),i.material=E,w.map?.dispose(),w.dispose(),E.addEventListener(`dispose`,()=>u.map.dispose()),m0(a,l.edge);let mt=e=>a.morphTargetInfluences[a.morphTargetDictionary[e]]??0;return()=>{t.getWorldPosition(m.value),t.getWorldQuaternion(C),_.value.set(s,0,0).applyQuaternion(C),v.value.set(0,1,0).applyQuaternion(C),b.value.set(0,0,s).applyQuaternion(C),S.value.set(mt(`blinkRight`),mt(`blinkLeft`))}}function g0(e,t,n=1){let r=j(e.channel).mul(n),i=f,a=pt.dFdy().cross(i),o=i.cross(pt.dFdx()),s=a.mul(r.dFdx().x).add(o.mul(r.dFdy().x)),c=a.mul(r.dFdx().y).add(o.mul(r.dFdy().y)),l=s.dot(s).max(c.dot(c)).max(1e-20).inverseSqrt(),u=tt(e,r).xyz.mul(2).sub(1),d=s.mul(u.x.mul(t.x)).add(c.mul(u.y.mul(t.y)));return i.mul(u.z).add(d.mul(l)).normalize()}function _0(){let e=/* @__PURE__ */ new Uint8Array(32768),t=203,n=()=>(t=t*16807%0x7fffffff)/0x7fffffff,r=[4,8,16,32,64,128].map(e=>{let t=Array.from({length:e*e},()=>n()-.5);return(n,r)=>{let i=n*e/128,a=r*e/128,o=Math.floor(i),s=Math.floor(a),c=H.smoothstep(i-o,0,1),l=H.smoothstep(a-s,0,1),u=(n,r)=>t[n%e+r%e*e];return(u(o,s)*(1-c)+u(o+1,s)*c)*(1-l)+(u(o,s+1)*(1-c)+u(o+1,s+1)*c)*l}});for(let t=0;t<16384;t++){let n=r.map(e=>e(t%128,Math.floor(t/128)));e[2*t]=255*H.clamp(.5+.56*n[0]+.4*n[1]+.26*n[2]+.14*n[3],0,1),e[2*t+1]=255*H.clamp(.5+.38*n[3]+.42*n[4]+.62*n[5],0,1)}let i=new tr(e,128,128,dn);return i.wrapS=i.wrapT=_n,i.generateMipmaps=!0,i.magFilter=gr,i.minFilter=ur,i.needsUpdate=!0,i}function ev(e,t,n,r){let i=st(r.x.add(r.z.mul(.735)),r.y.sub(r.z.mul(.49))),a=st(r.z.sub(r.y.mul(.48)),r.y.add(r.x.mul(.57))),s=tt(t,i.mul(14.7)).rg.sub(.5),c=tt(t,a.mul(7.6)).rg.sub(.5),l=tt(t,j(1).mul(.414)).rg.sub(.5),u=o(.082,.61,e.g),d=u.mul(u.oneMinus()).mul(4),f=n?o(.172,.22,r.z).oneMinus().mul(o(1.583,1.662,r.y)).mul(o(1.763,1.805,r.y).oneMinus()):M(.48),p=s.r.mul(.107).add(s.g.mul(.046)).add(c.r.mul(.082)).add(c.g.mul(.039)).add(l.g.mul(.065)),m=u.sub(.5).mul(.155).add(p),h=f.mul(d).mul(m);return e.add(h.mul(N(1.01,.94,.865))).max(.002)}function tv(e,t,n){let r=n?-1:1,i=t(`head`),a=t(`upperChest`),s=e.getObjectByName(`Hood`),c=[`jaw25`,`jaw50`,`jaw75`,`open`].map(e=>s?.morphTargetDictionary?.[e]),l=g(new U),u=[`left`,`right`].map((e,n)=>({upper:t(e+`UpperArm`),lower:t(e+`LowerArm`),side:n?-1:1,volume:g(new cr)})),d=new U,f=new U,p=new U,m=e=>o(1.535,1.564,e.y).oneMinus().mul(o(.01,.068,e.z));return{update:function(){let e=0;for(let t=0;t<c.length;t++)e+=(s?.morphTargetInfluences?.[c[t]]??0)*(t+1)/4;i.localToWorld(l.value.set(0,-.037-.035*e,r*(.11-.014*e)));for(let{upper:e,lower:t,side:n,volume:i}of u){e.getWorldPosition(d).lerp(t.getWorldPosition(f),.36),a.localToWorld(p.set(r*n*.127,-.009,r*.004));let o=1-H.smoothstep(d.distanceTo(p),.086,.19);d.lerp(p,.58),i.value.set(d.x,d.y,d.z,o)}},visibility:function(e,t){if(t)return o(.036,.124,x.distance(l)).oneMinus().mul(m(e)).mul(.82).oneMinus();let n=({volume:e})=>o(.012,.124,x.distance(e.xyz)).oneMinus().mul(e.w),r=n(u[0]).add(n(u[1])),i=o(.004,.092,x.y).oneMinus();return r.mul(.78).oneMinus().mul(i.mul(.62).oneMinus())},throatLighting:function(e){let t=te.mul(rt(l,1)).xyz.sub(pt),n=m(e).mul(o(.064,.15,t.length()).oneMinus()),r=new ie,i=r.directRectArea;return r.directRectArea=function(e,r){let a=e.lightPosition.sub(pt).normalize(),s=t.dot(a),c=t.sub(a.mul(s)).length(),l=o(.012,.109,c).oneMinus().mul(o(-.02,.031,s)),u=n.mul(l).mul(.76).oneMinus();i.call(this,{...e,lightColor:e.lightColor.mul(u)},r)},r}}}function nv(e,t,n,r,i,a){let s=new A({name:e.name,map:e.map,side:e.side,normalMap:e.normalMap,normalScale:e.normalScale,color:e.color,metalness:0,ior:1.52,roughness:.31,specularIntensity:1});if(n?(s.aoMap=e.aoMap,s.roughness=e.roughness):s.color.multiplyScalar(.85),!n&&e.name===`Bicolor`){s.map.repeat.y=0,s.map.offset.y=1-.5/s.map.image.height;let e=/* @__PURE__ */ new Uint8Array(64);for(let t=0;t<e.length;t++){let n=t/(e.length-1);e[t]=Math.round(255*(.045+.955*n**1.7))}let t=new tr(e,1,e.length,tn);t.magFilter=t.minFilter=gr,t.needsUpdate=!0,s.aoMap=t}let c=e.name===`Hood`,l=d.mul(N(t,1,t)),u=o(.09,.57,k.g),p=c?o(a?.212:.225,a?.227:.244,l.z).mul(o(.026,.06,k.r).oneMinus()):M(0),m=tt(r,j(1).mul(c?.286:.345)).rg.sub(.5),h=tt(r,j(1).mul(.127)).rg.sub(.5),g=tt(r,j(1).mul(.048)).r.sub(.5),_=c?y(M(.36),M(.47),u):y(M(.302),M(.359),u),v=c?y(M(.056),M(.022),u).mul(p.oneMinus()):y(M(.051),M(.009),u);s.roughnessNode=y(_,M(.268),p).add(m.r.mul(.045)).add(m.g.mul(.094)).add(h.r.mul(.062)).add(h.g.mul(.034)).sub(c?.022:.008).add(g.mul(.041)).add(v).clamp(.185,.62);let b=o(.075,.53,k.g),x=c?N(.065,.107,.146):N(.092,.139,.185);if(s.colorNode=ev(k.rgb,r,c,l).mul(x.mul(b).add(1)),e.normalMap){let t=p.mul(1.1).add(c?.88:1.28).mul(1.1284),n=g0(e.normalMap,e.normalScale),r=g0(e.normalMap,e.normalScale,.212);s.normalNode=y(f,n,t).add(r.sub(f).mul(c?.41:.57)).normalize()}if(c&&(s.receivedShadowNode=le(([e])=>e.mul(.58).add(.42))),s.setupEnvironment=e0,i&&(s.aoNode=(s.aoMap?ft:M(1)).mul(i.visibility(l,c)),c)){s.setupLightingModel=()=>i.throatLighting(l);let e=N(l.x.abs(),l.y,l.z).sub(N(.011,1.611,a?.226:.242)).div(N(.009,.012,.01)),t=o(.68,1.25,e.length()).oneMinus();s.colorNode=s.colorNode.mul(t.mul(-.97).add(1)),s.aoNode=s.aoNode.mul(t.mul(-.95).add(1))}return s}function rv(e,t=!1,n=!1,r,i=!1){let a=/* @__PURE__ */ new Map,o=_0(),s=r&&tv(e,r,t);function c(e){if(a.has(e))return a.get(e);let r=e.name===`Bicolor`||e.name===`Hood`?nv(e,t?-1:1,n,o,s,i):e;return a.set(e,r),r}e.traverse(e=>{e.isMesh&&(e.castShadow=e.receiveShadow=!0,e.material=Array.isArray(e.material)?e.material.map(c):c(e.material))});for(let[e,t]of a)t!==e&&e.dispose();([...a].find(([e,t])=>e!==t)?.[1])?.addEventListener(`dispose`,()=>o.dispose());let l=r&&h0(e,r(`head`),t,i);return()=>{s?.update(),l?.()}}function iv(e,t,n=globalThis.innerWidth){pe.setLTC(me.init()),e.toneMapping=7,e.toneMappingExposure=.79;let r=function(e,t){let n=t0(e),r=h1();return m1.set(n.texture,r),t.environment=n.texture,t.environmentIntensity=1,()=>{m1.delete(n.texture),r.dispose(),n.dispose()}}(e,t),{key:i,shadow:a}=n0(t);a.castShadow=!0;let o=n<720?512:768;return a.shadow.mapSize.set(o,o),a.shadow.camera.coordinateSystem=e.coordinateSystem,a.shadow.camera.near=.1,a.shadow.bias=-65e-5,a.shadow.normalBias=.0031,a.shadow.radius=o/190,a.shadow.intensity=.74,e.shadowMap.enabled=!0,e.shadowMap.type=1,i.castShadow=!0,i.shadow=a.shadow,i.shadow.shadowNode=b(a),{dispose(){a.dispose(),r()}}}async function av(e,t){let{position:n,normal:r}=e.attributes,i=e.morphAttributes,a=n.count,o=new Uint32Array(a),s=performance.now();async function c(e){for(let n=0;n<i.position.length;n++){let r=i.position[n].array,c=i.normal[n].array;for(let t=0,i=0;t<a;t++,i+=3){if(!(r[i]||r[i+1]||r[i+2]||c[i]||c[i+1]||c[i+2]))continue;let a=o[t]++;if(!e)continue;let s=8*a;e[s]=r[i],e[s+1]=r[i+1],e[s+2]=r[i+2],e[s+3]=n,e[s+4]=c[i],e[s+5]=c[i+1],e[s+6]=c[i+2]}performance.now()-s>6&&(await ui(t),s=performance.now())}}await c();let l=o.reduce((e,t)=>e+t,a),u=new Float32Array(l*8),d=a;for(let e=0;e<a;e++){let t=d+o[e],i=8*e;u[i]=n.getX(e),u[i+1]=n.getY(e),u[i+2]=n.getZ(e),u[i+3]=d,u[i+4]=r.getX(e),u[i+5]=r.getY(e),u[i+6]=r.getZ(e),u[i+7]=t,o[e]=d,d=t}return await c(u),u}async function ov(t,n,r){if(!t.backend.isWebGPUBackend||!n.canCorrect)return;let i=n.vrm.scene.getObjectByName(`Suit`),a=i.geometry,o=i.morphTargetInfluences,{position:s,normal:c}=a.morphAttributes,l=a.attributes.position.count;if(!a.morphTargetsRelative||!s||s.length!==o.length||c?.length!==o.length||a.morphAttributes.color||![...s,...c].every(e=>e.isBufferAttribute&&!e.normalized&&e.itemSize===3&&e.count===l))return;let d=await av(a,r);r.throwIfAborted();let f=new ce(d,4),p=u(f,`vec4`,f.count).toReadOnly(),m=e(o,`float`),h=new ce(l,4),g=new ce(l,4),_=u(h,`vec4`,l),v=u(g,`vec4`,l),y=le(()=>{D(se.greaterThanEqual(w(l)),()=>{it()});let e=se.mul(2),t=p.element(e).toVar(),n=p.element(e.add(1)).toVar(),r=t.xyz.toVar(),i=n.xyz.toVar();he({start:w(t.w),end:w(n.w),type:`uint`},({i:e})=>{let t=e.mul(2),n=p.element(t).toVar(),a=m.element(w(n.w)).toVar();r.addAssign(n.xyz.mul(a)),i.addAssign(p.element(t.add(1)).xyz.mul(a))}),_.element(se).assign(rt(r,1)),v.element(se).assign(rt(i,0))})().compute(l);t.compute(y),a.setAttribute(`position`,h),a.setAttribute(`normal`,g),a.morphAttributes={},a.addEventListener(`dispose`,()=>{y.dispose(),t.backend.destroyAttribute(f)});let b=o.slice();return n.prepareDraw=()=>{if(!o.every((e,t)=>e===b[t])){t.compute(y);for(let e=0;e<o.length;e++)b[e]=o[e]}},d}var sv=r(`color`,`color`),cv=r(`map`,`texture`),lv=r(`normalMap`,`texture`),uv=r(`normalScale`,`vec2`),dv=r(`emissive`,`color`),fv=r(`emissiveIntensity`,`float`),pv=r(`emissiveMap`,`texture`),mv=r(`shadeColorFactor`,`color`),hv=r(`shadeMultiplyTexture`,`texture`),gv=r(`shadingShiftFactor`,`float`),_v=r(`shadingShiftTexture`,`texture`),ey=r(`shadingShiftTextureScale`,`float`),ty=r(`shadingToonyFactor`,`float`),ny=r(`rimLightingMixFactor`,`float`),ry=r(`rimMultiplyTexture`,`texture`),iy=r(`matcapFactor`,`color`),ay=r(`matcapTexture`,`texture`),oy=r(`parametricRimColorFactor`,`color`),sy=r(`parametricRimLiftFactor`,`float`),cy=r(`parametricRimFresnelPowerFactor`,`float`),ly=r(`outlineWidthMultiplyTexture`,`texture`),uy=r(`outlineWidthFactor`,`float`),dy=r(`outlineColorFactor`,`color`),fy=r(`outlineLightingMixFactor`,`float`),py=r(`uvAnimationMaskTexture`,`texture`),my=r(`uvAnimationScrollXOffset`,`float`),hy=r(`uvAnimationScrollYOffset`,`float`),gy=r(`uvAnimationRotationPhase`,`float`),_y=class extends oe{constructor(e){super(`vec2`),this.hasMaskTexture=e}setup(){let e=M(1);this.hasMaskTexture&&(e=rt(py).context({getUV:()=>j()}).r);let t=j(),n=gy.mul(e),r=re(n),i=S(n);t=t.sub(st(.5,.5)),t=t.mul(T(r,i,i.negate(),r)),t=t.add(st(.5,.5));let a=st(my,hy).mul(e);return t=t.add(a)}},e2=C.normalView,t2=de(et,`vec3`,`ShadeColor`),n2=de(et,`float`,`ShadingShift`),r2=de(et,`float`,`ShadingToony`),i2=de(et,`float`,`RimLightingMix`),a2=de(et,`vec3`,`RimMultiply`),o2=de(et,`vec3`,`matcap`),s2=de(et,`vec3`,`ParametricRim`),c2=le(({a:e,b:t,t:n})=>{let r=n.sub(e),i=t.sub(e);return r.div(i).clamp()}),l2=le(({dotNL:e})=>{let t=M(1).sub(r2),n=e.add(n2);return n=c2({a:t.negate(),b:t,t:n}),n=n.mul(1)}),u2=le(({shading:e,lightColor:t})=>{let n=y(t2,_e.rgb,e);return t.mul(nt({diffuseColor:n}))}),d2=class extends ge{constructor(){super()}direct({lightDirection:e,lightColor:t,reflectedLight:n}){let r=l2({dotNL:e2.dot(e).clamp(-1,1)});n.directDiffuse.addAssign(u2({shading:r,lightColor:t})),n.directSpecular.addAssign(s2.add(o2).mul(a2).mul(y(N(0),nt({diffuseColor:t}),i2)))}indirect(e){this.indirectDiffuse(e),this.indirectSpecular(e)}indirectDiffuse(e){let{irradiance:t,reflectedLight:n}=e.context;n.indirectDiffuse.addAssign(t.mul(nt({diffuseColor:_e.rgb})))}indirectSpecular(e){let{reflectedLight:t}=e.context;t.indirectSpecular.addAssign(s2.add(o2).mul(a2).mul(y(N(1),N(0),i2)))}},f2={None:`none`,WorldCoordinates:`worldCoordinates`,ScreenCoordinates:`screenCoordinates`},p2=le(({parametricRimLift:e,parametricRimFresnelPower:t,parametricRimColor:n})=>{let r=m.normalize(),i=e2.dot(r.negate());return M(1).sub(i).add(e).clamp().pow(t).mul(n)}),m2=class extends lt{customProgramCacheKey(){let e=super.customProgramCacheKey();return e+=`isOutline:${this.isOutline},`}get isMToonNodeMaterial(){return!0}constructor(e={}){super(),e.transparentWithZWrite&&(e.depthWrite=!0),delete e.transparentWithZWrite,delete e.giEqualizationFactor,delete e.v0CompatShade,delete e.debugMode,this.emissiveNode=null,this.lights=!0,this.color=new B(1,1,1),this.map=null,this.emissive=new B(0,0,0),this.emissiveIntensity=1,this.emissiveMap=null,this.normalMap=null,this.normalScale=new V(1,1),this.shadeColorFactor=new B(0,0,0),this.shadeMultiplyTexture=null,this.shadingShiftFactor=0,this.shadingShiftTexture=null,this.shadingShiftTextureScale=1,this.shadingToonyFactor=.9,this.rimLightingMixFactor=1,this.rimMultiplyTexture=null,this.matcapFactor=new B(1,1,1),this.matcapTexture=null,this.parametricRimColorFactor=new B(0,0,0),this.parametricRimLiftFactor=0,this.parametricRimFresnelPowerFactor=5,this.outlineWidthMode=f2.None,this.outlineWidthMultiplyTexture=null,this.outlineWidthFactor=0,this.outlineColorFactor=new B(0,0,0),this.outlineLightingMixFactor=1,this.uvAnimationScrollXSpeedFactor=0,this.uvAnimationScrollYSpeedFactor=0,this.uvAnimationRotationSpeedFactor=0,this.uvAnimationMaskTexture=null,this.shadeColorNode=null,this.shadingShiftNode=null,this.shadingToonyNode=null,this.rimLightingMixNode=null,this.rimMultiplyNode=null,this.matcapNode=null,this.parametricRimColorNode=null,this.parametricRimLiftNode=null,this.parametricRimFresnelPowerNode=null,this.uvAnimationScrollXOffset=0,this.uvAnimationScrollYOffset=0,this.uvAnimationRotationPhase=0,this.isOutline=!1,this._animatedUVNode=null,this.setValues(e)}setupLightingModel(){return new d2}setup(e){this._animatedUVNode=new _y((this.uvAnimationMaskTexture&&this.uvAnimationMaskTexture.isTexture===!0)??!1),super.setup(e)}setupDiffuseColor(e){let t=null;if(this.colorNode==null){if(t=rt(sv.rgb,1),this.map&&this.map.isTexture===!0){let e=cv.context({getUV:()=>this._animatedUVNode});t=t.mul(e)}this.colorNode=t}this.vertexColors===!0&&e.geometry.hasAttribute(`color`)&&(console.warn(`MToonNodeMaterial: MToon ignores vertex colors. Consider using a model without vertex colors instead.`),this.vertexColors=!1),super.setupDiffuseColor(e),this.colorNode===t&&(this.colorNode=null)}setupVariants(){t2.assign(this._setupShadeColorNode()),n2.assign(this._setupShadingShiftNode()),r2.assign(this._setupShadingToonyNode()),i2.assign(this._setupRimLightingMixNode()),a2.assign(this._setupRimMultiplyNode()),o2.assign(this._setupMatcapNode()),s2.assign(this._setupParametricRimNode())}setupNormal(e){let t=this.normalNode;if(this.normalNode==null){if(this.normalNode=v,this.normalMap&&this.normalMap.isTexture===!0){let e=lv.context({getUV:()=>this._animatedUVNode});this.normalNode=ue(e,uv)}this.isOutline&&(this.normalNode=this.normalNode.negate())}let n=this.normalNode;return this.normalNode=t,n}setupLighting(e){let t=null;if(this.emissiveNode==null){if(t=dv.rgb.mul(fv),this.emissiveMap&&this.emissiveMap.isTexture===!0){let e=pv.context({getUV:()=>this._animatedUVNode});t=t.mul(e.rgb)}this.emissiveNode=t}let n=super.setupLighting(e);return this.emissiveNode===t&&(this.emissiveNode=null),n}setupOutput(e,t){return this.isOutline&&this.outlineWidthMode!==f2.None&&(t=rt(y(dy,t.xyz.mul(dy),fy),t.w)),super.setupOutput(e,t)}setupPosition(e){let n=this.positionNode;if(this.isOutline&&this.outlineWidthMode!==f2.None){this.positionNode??=_;let e=t.normalize(),n=uy;if(this.outlineWidthMultiplyTexture&&this.outlineWidthMultiplyTexture.isTexture===!0){let e=ly.context({getUV:()=>this._animatedUVNode});n=n.mul(e.g)}let r=ae(a.mul(e)),o=n.mul(r).mul(e);if(this.outlineWidthMode===f2.WorldCoordinates)this.positionNode=this.positionNode.add(o);else if(this.outlineWidthMode===f2.ScreenCoordinates){let e=ct.element(1).y,t=i.mul(_);this.positionNode=this.positionNode.add(o.div(e).mul(t.z.negate()))}this.positionNode??=_}let r=super.setupPosition(e);return r.z.add(r.w.mul(1e-6)),this.positionNode=n,r}copy(e){return this.color.copy(e.color),this.map=e.map??null,this.emissive.copy(e.emissive),this.emissiveIntensity=e.emissiveIntensity,this.emissiveMap=e.emissiveMap??null,this.normalMap=e.normalMap??null,this.normalScale.copy(e.normalScale),this.shadeColorFactor.copy(e.shadeColorFactor),this.shadeMultiplyTexture=e.shadeMultiplyTexture??null,this.shadingShiftFactor=e.shadingShiftFactor,this.shadingShiftTexture=e.shadingShiftTexture??null,this.shadingShiftTextureScale=e.shadingShiftTextureScale,this.shadingToonyFactor=e.shadingToonyFactor,this.rimLightingMixFactor=e.rimLightingMixFactor,this.rimMultiplyTexture=e.rimMultiplyTexture??null,this.matcapFactor.copy(e.matcapFactor),this.matcapTexture=e.matcapTexture??null,this.parametricRimColorFactor.copy(e.parametricRimColorFactor),this.parametricRimLiftFactor=e.parametricRimLiftFactor,this.parametricRimFresnelPowerFactor=e.parametricRimFresnelPowerFactor,this.outlineWidthMode=e.outlineWidthMode,this.outlineWidthMultiplyTexture=e.outlineWidthMultiplyTexture??null,this.outlineWidthFactor=e.outlineWidthFactor,this.outlineColorFactor.copy(e.outlineColorFactor),this.outlineLightingMixFactor=e.outlineLightingMixFactor,this.uvAnimationScrollXSpeedFactor=e.uvAnimationScrollXSpeedFactor,this.uvAnimationScrollYSpeedFactor=e.uvAnimationScrollYSpeedFactor,this.uvAnimationRotationSpeedFactor=e.uvAnimationRotationSpeedFactor,this.uvAnimationMaskTexture=e.uvAnimationMaskTexture??null,this.shadeColorNode=e.shadeColorNode??null,this.shadingShiftNode=e.shadingShiftNode??null,this.shadingToonyNode=e.shadingToonyNode??null,this.rimLightingMixNode=e.rimLightingMixNode??null,this.rimMultiplyNode=e.rimMultiplyNode??null,this.matcapNode=e.matcapNode??null,this.parametricRimColorNode=e.parametricRimColorNode??null,this.parametricRimLiftNode=e.parametricRimLiftNode??null,this.parametricRimFresnelPowerNode=e.parametricRimFresnelPowerNode??null,this.isOutline=e.isOutline??null,super.copy(e)}update(e){this.uvAnimationScrollXOffset+=e*this.uvAnimationScrollXSpeedFactor,this.uvAnimationScrollYOffset+=e*this.uvAnimationScrollYSpeedFactor,this.uvAnimationRotationPhase+=e*this.uvAnimationRotationSpeedFactor}_setupShadeColorNode(){if(this.shadeColorNode!=null)return this.shadeColorNode.rgb;let e=mv.rgb;if(this.shadeMultiplyTexture&&this.shadeMultiplyTexture.isTexture===!0){let t=hv.context({getUV:()=>this._animatedUVNode});e=e.mul(t.rgb)}return e}_setupShadingShiftNode(){if(this.shadingShiftNode!=null)return M(this.shadingShiftNode);let e=gv;if(this.shadingShiftTexture&&this.shadingShiftTexture.isTexture===!0){let t=_v.context({getUV:()=>this._animatedUVNode});e=e.add(t.r.mul(ey))}return e}_setupShadingToonyNode(){return this.shadingToonyNode==null?ty:M(this.shadingToonyNode)}_setupRimLightingMixNode(){return this.rimLightingMixNode==null?ny:M(this.rimLightingMixNode)}_setupRimMultiplyNode(){return this.rimMultiplyNode==null?this.rimMultiplyTexture&&this.rimMultiplyTexture.isTexture===!0?ry.context({getUV:()=>this._animatedUVNode}).rgb:N(1):this.rimMultiplyNode.rgb}_setupMatcapNode(){return this.matcapNode==null?this.matcapTexture&&this.matcapTexture.isTexture===!0?ay.context({getUV:()=>ut.mul(1,-1).add(0,1)}).rgb.mul(iy.rgb):N(0):this.matcapNode.rgb}_setupParametricRimNode(){let e=this.parametricRimColorNode==null?oy.rgb:this.parametricRimColorNode.rgb;return p2({parametricRimLift:this.parametricRimLiftNode==null?sy:M(this.parametricRimLiftNode),parametricRimFresnelPower:this.parametricRimFresnelPowerNode==null?cy:M(this.parametricRimFresnelPowerNode),parametricRimColor:e})}},h2=[[12.58,-75,168.55],[-30.59,-73.9,-54.81],[-43.84,-73.92,180.66],[70.56,-73.92,176.93],[35.93,-74.52,-40.52],[32.24,-73.92,193.81],[9.38,-73.92,-59.26],[-55.22,-74.84,149.06],[77.28,-74.9,145.63],[-4.9,-73.92,194.65],[-43.31,-74.21,-36.55],[25.16,-74.65,-51.81],[-9.67,-73.92,-60.55],[-51.65,-74.67,168.86],[76.59,-74.67,165.28],[-38.61,-74.56,-46.53],[37.28,-73.92,192.82],[-4.64,-74.96,-58.12],[-18.84,-73.91,-59.23],[-3.49,-74.96,188.75],[-26.33,-74.95,-54.11],[36.57,-74.96,186.97],[73.95,-74.67,171.47],[17.86,-74.66,-55.62],[-48.07,-74.67,175.06],[.06,-74.67,-59.46],[31.19,-74.62,-46.77],[-33.44,-74.63,-51.67],[-14.21,-74.67,-58.96],[-22.84,-74.66,-57.01],[-8.43,-74.67,191.72],[33.75,-74.67,191.64],[-42.33,-74.67,179.66],[-54.26,-74.96,157.91],[38.73,-74.61,-31.97],[77.54,-74.96,154.5],[68.91,-74.67,175.99],[-40.01,-74.78,-42.24],[9.35,-74.67,-58.18],[27.94,-74.93,-48.08],[-3.28,-74.67,192.68],[-8.36,-73.92,193.78],[72.32,-74.96,170.21],[-26.76,-74.66,-55.55],[21.82,-73.91,-54.91],[71.6,-74.67,174.23],[33.31,-74.87,-42.51],[13.57,-74.96,-55.6],[-42.21,-74.38,-40.17]],g2={radius:[.48,.52,.67,.92],poses:{Lift:[.9,.02,.24,.62],Wave:[.63,.29,1.41,1.91],Side:[.03,-.12,0,.28],Curl:[.07,.06,1.36,1.76],Reach:[.21,1.16,.05,.38],Guard:[.2,1.1,1.08,1.59],Inward:[.32,.43,-1.07,1.45],High:[-1.05,.05,.06,.49],HighCurl:[-.84,.3,1.3,1.81]}},_2=Object.entries(mi.profiles),e4=mi.contact[1]-mi.contact[0],{clamp:t4,smoothstep:Y}=H,n4=1-hi(1.36),r4=[[`left`,1],[`right`,-1]],i4=new U(1,0,0);function a4({x:e,y:t,z:n,w:r}){let i=Math.hypot(r,e),a=Math.hypot(t,n);return i<1e-7||a<1e-7?0:2*Math.atan2(a,i)*(r*n-e*t)/(i*a)}function o4(e,t,n){if(t<=0)return 0;e.updateWorldMatrix(!0,!1);let r=n.setFromMatrixColumn(e.matrixWorld,1).normalize().y;return(1-Y(n.set(0,-.042,0).applyMatrix4(e.matrixWorld).y,.001,.01))*Y(r,.89,.995)*Y(t,.75,1.32)}function s4(e,t,n){let r=Object.values(g2.poses),i=Object.keys(g2.poses).map(e=>t[n+`Sleeve`+e]);if(i.some(e=>e===void 0))return()=>{};let[a,o,s,c]=g2.radius,l=new Float32Array(i.length);return(t,n,u,d)=>{let f=1-Y(t,.98,1.265)*(1-Y(Math.abs(n),.12,.67)),p=0;for(let e=0;e<i.length;e++){let i=r[e],f=((t-i[0])/a)**2+((n-i[1])/o)**2+((u-i[2])/s)**2+((d-i[3])/c)**2;p+=l[e]=Math.exp(-.5*f)}for(let t=0;t<i.length;t++)e.morphTargetInfluences[i[t]]=f*l[t]/p}}function c4(e,t){let n=e?.morphTargetDictionary;if(n?.ThighContact===void 0)return()=>{};let r={left:s4(e,n,`left`),right:s4(e,n,`right`)},i=(t,r)=>{e.morphTargetInfluences[n[t]]=t4(r,0,1)},a=new I,o=new U,s=new mn;function c(e,t,n){i(e,Math.max(0,n)),i(t,Math.max(0,-n))}return()=>{let e=0;for(let[l,u]of r4){let d=e=>t(l+e).quaternion;a.copy(d(`Shoulder`)).multiply(d(`UpperArm`)),o.copy(i4).applyQuaternion(a);let f=Math.atan2(-u*o.y,o.x)-.075,p=Math.asin(t4(u*o.z,-1,1)),m=-s.setFromQuaternion(a,`ZYX`).x,h=hi(f),g=(1-Y(Math.abs(p+.093),0,.055))*(1-Y(Math.abs(m),0,.14));if(i(l+`ArmContact`,Y(f,1.235,1.3)*h*g),n[l+`AxillaPress`]!==void 0&&i(l+`AxillaPress`,Math.min(1,(1-h)/n4)*g),n[l+`AxillaFold`]!==void 0){let e=Y(m+.3*Y(p,.5,.9),.7,1.19);i(l+`AxillaFold`,e*Y(f,.5,.95)*Y(p,.06,.44))}i(l+`ArmRaise`,Y(u*s.setFromQuaternion(d(`UpperArm`),`ZYX`).z,.04,1.065));let _=-u*s.setFromQuaternion(d(`LowerArm`),`YZX`).y;if(r[l](f,p,m,_),n[l+`Elbow125`]!==void 0){let e=H.radToDeg(_-mi.offset);for(let[t,[,n,r]]of _2)i(l+t,Y(e,n,r));if(n[l+`ElbowPress125`]!==void 0){let t=Math.min(e,mi.contact.at(-1));for(let e of mi.contact)i(l+`ElbowPress`+e,1-Math.abs(t-e)/e4)}}else i(l+`ElbowFlex`,Y(_,.08,2.042));let v=-u*a4(d(`Hand`));if(c(l+`WristFlex`,l+`WristExtend`,Math.sign(v)*Y(Math.abs(v),0,H.degToRad(82))),n[l+`PalmPress`]!==void 0&&i(l+`PalmPress`,o4(t(l+`Hand`),-v,o)),n[l+`IndexCurl`]!==void 0){for(let e of[`Index`,`Middle`,`Ring`,`Little`]){let t=d(e+`Intermediate`),n=t4(-u*2*Math.atan2(t.z,t.w)/1.53,0,1);i(l+e+`Curl`,n*(.24+.76*n))}let e=d(`ThumbMetacarpal`);i(l+`ThumbCurl`,-u*s.setFromQuaternion(e,`XYZ`).z/1.08)}let y=s.setFromQuaternion(d(`UpperLeg`),`YZX`),b=u*y.z,x=-y.x;e-=b,i(l+`HipFlex`,Y(x,0,1.309)),i(l+`HipOpen`,Y(b,0,.471));let S=d(`LowerLeg`),C=2*Math.atan2(S.x*Math.sign(S.w),Math.abs(S.w));i(l+`KneeFlex`,Y(C,0,1.937)),n[l+`KneePress`]!==void 0&&i(l+`KneePress`,Y(C,.24,1.43)*(1-Y(C,1.71,2.076)));let w=s.setFromQuaternion(d(`Foot`),`XZY`).x;c(l+`AnkleFlex`,l+`AnkleExtend`,-w/(w<0?.419:.559))}i(`ThighContact`,e/.14);let l=0,u=0;for(let e of[`spine`,`chest`,`upperChest`])s.setFromQuaternion(t(e).quaternion,`YXZ`),l+=s.x,u+=s.z;c(`WaistForward`,`WaistBack`,l/.39),c(`WaistLeft`,`WaistRight`,u/.4),c(`NeckForward`,`NeckBack`,s.setFromQuaternion(t(`neck`).quaternion,`YXZ`).x/.27)}}function l4(e=!0,t=[]){let n=h2.concat(t),r=new U,i=new U,a=new I;return(t,o)=>{if(t.getWorldPosition(i),!e)return i.y;t.getWorldQuaternion(a);let s=r.set(0,1,0).applyQuaternion(a.invert()),c=1/0;for(let e of n)c=Math.min(c,(o?-s.x:s.x)*e[0]+s.y*e[1]+s.z*e[2]);return i.y+.001*c}}function u4(e,t=!0){let n=e(`hips`),r=r4.map(([t])=>e(t+`Foot`)),i=n.position.x,a=n.position.z,o=r.map(e=>e.getWorldPosition(new U)),s=(o[0].z+o[1].z)*.5-a,c=l4(t),l=new I,u=Math.min(...r.map(c)),d=new I,f=new U(0,1,0);return(t,p=0)=>{d.copy(n.quaternion).invert().multiply(l.setFromAxisAngle(f,p));let m=Math.max(Math.abs(t[0].hip),Math.abs(t[1].hip)),h=.07-.036*Y(m,0,.074),g=t4(Math.max(t[0].open,t[1].open),-h,0);for(let[n,[r,i]]of r4.entries()){let{hip:a,knee:o,open:s,ankle:c}=t[n],l=g*(1-Y(m,.05,.48)),u=Math.max(0,s)+l,f=Math.min(.54,1.45*Math.max(0,u))*Y(o,.13,1.45)*Y(a,.15,.9);e(r+`UpperLeg`).rotation.set(-a,i*f,i*u,`YZX`),e(r+`UpperLeg`).quaternion.premultiply(d),e(r+`LowerLeg`).rotation.x=o,e(r+`Foot`).rotation.set(c,0,-i*u,`XZY`)}n.position.x=i,n.position.z=a;let[_,v]=r.map((e,t)=>e.getWorldPosition(o[t])),y=1-Y(Math.abs(_.y-v.y),.018,.075),b=Math.sin(p),x=Math.cos(p),S=e=>(e.x-i)*b+(e.z-a)*x,C=S(_),w=S(v),T=1-Y(Math.abs(C-w),.055,.17),E=Y(Math.min(t[0].knee,t[1].knee),0,.016),D=(s-(C+w)*.5)*y*T*E;n.position.x+=D*b,n.position.z+=D*x,n.position.y+=u-Math.min(...r.map(c))}}var d4=`S18 Shiba • Live`,f4=Object.values(os);function p4(e){let t=new DataView(e);if(t.byteLength<28||t.getUint32(0)!==0x676c5446||t.getUint32(4,!0)!==2||t.getUint32(8,!0)!==t.byteLength||t.getUint32(16)!==0x4a534f4e)throw Error(`Invalid GLB`);let n=t.getUint32(12,!0);if(n>e.byteLength-20)throw Error(`Invalid header length`);let r=JSON.parse(new TextDecoder().decode(new Uint8Array(e,20,n))),{VRM:i,VRMC_vrm:a}=r.extensions||{},o=a?.humanoid?.humanBones??i?.humanoid?.humanBones,s=Array.isArray(o)?Object.fromEntries(o.map(e=>[e.bone,e])):o;if(!s||!f4.every(e=>r.nodes?.[s[e]?.node]))throw Error(`Incomplete VRM humanoid`);for(let e of[...r.buffers||[],...r.images||[]])if(e.uri&&!/^data:/i.test(e.uri))throw Error(`External asset`);return a?`1.0`:`0.x`}function m4(e){let t=e.expressionManager,n=e.lookAt,r=e=>!!t?.getExpression(e),i=(e,n)=>t?.setValue(e,n),a=n?.applier instanceof il,o=r(`blink`)&&!(r(`blinkLeft`)&&r(`blinkRight`));return n&&(n.autoUpdate=!1,n.update(0)),e=>{for(let[t,n]of Object.entries(e))o&&t.startsWith(`blink`)||a&&t.startsWith(`look`)||i(t,n);if(o&&i(`blink`,(e.blinkLeft+e.blinkRight)*.5),a&&(n.yaw=30*(e.lookLeft-e.lookRight),n.pitch=20*(e.lookDown-e.lookUp)),r(`aa`)){let t=0;for(let[n,i]of[[`ih`,.26],[`ou`,.46],[`ee`,.53],[`oh`,.86]])r(n)||(t+=e[n]*i);t&&i(`aa`,e.aa+t)}}}function h4(e,t){let n=t(`head`).getWorldPosition(new U),r=Math.min(...[`leftFoot`,`rightFoot`].map(e=>t(e).getWorldPosition(new U).y)),i=n.y-r;if(!(i>0&&Number.isFinite(i)))throw Error(`Invalid humanoid scale`);let a=new lr().setFromObject(e.scene,!0),o=Math.min(n.y+i*.65,Math.max(n.y+i*.11,a.max.y)),s=Math.max(r-i*.22,Math.min(r,a.min.y)),c=o-s,l=[`leftUpperArm`,`rightUpperArm`].map(e=>t(e).getWorldPosition(new U));return{head:n,top:o,bottom:s,height:c,centre:l[0].lerp(l[1],.5)}}function g4(e,t){let n=e.expressionManager,r=t.morphTargetDictionary,i=Object.entries(r).filter(([e])=>e!==`ArmContours`),a=i.every(([e])=>n?.getExpression(`s18_`+e)),o=t.morphTargetInfluences.slice();return{morphTargetDictionary:r,morphTargetInfluences:o,apply(e){for(let[r,s]of i){let i=e?o[s]:0;a?n.setValue(`s18_`+r,i):t.morphTargetInfluences[s]=i}}}}function _4(e,t){let n=t===`0.x`;a1.rotateVRM0(e),e.scene.updateMatrixWorld(!0);let r=t=>e.humanoid.getNormalizedBoneNode(t);if(!f4.every(r))throw Error(`Missing required bone`);let i=e.scene.getObjectByName(`Suit`),a=e.meta.name??e.meta.title,o=(a===`S18 Husky • Live`||a===d4)&&i?.morphTargetDictionary?.leftAxilla!==void 0&&[`chest`,`upperChest`,`neck`,...[`left`,`right`].flatMap(e=>[`Shoulder`,`ThumbMetacarpal`,`ThumbDistal`,...[`Index`,`Middle`,`Ring`,`Little`].flatMap(e=>[e+`Intermediate`,e+`Distal`])].map(t=>e+t))].every(r),s=o?g4(e,i):null,c=o?rv(e.scene,n,!!i.material?.aoMap,r,a===d4):null;e.scene.traverse(e=>{e.isSkinnedMesh&&(e.frustumCulled=!1,!o&&e.geometry.hasAttribute(`tangent`)&&e.geometry.deleteAttribute(`tangent`)),e.isMesh&&!e.material?.isMToonMaterial&&(e.castShadow=e.receiveShadow=!0)});let l=o?null:h4(e,r),u=m4(e),d=(t,n)=>e.expressionManager?.setValue(t,n),f=c4(s,r),p=o?li(e.scene):null,m=u4(r,!!o),h=(e,t,n,i,...a)=>{ci(r,e,t,n,i,...a);let o=s?.morphTargetDictionary[e+`Axilla`];o!==void 0&&(s.morphTargetInfluences[o]=di(n,i))},g={vrm:e,version:t,bone:r,expr:d,setArm:h,setLegs:m,fitArm:o?pi(r,h):(e,t,n,r,i,a,o,s,c,l,u,d)=>{h(e,t,n,r,i,a,o,s,c,l,d),u?.()},driveFace:u,frame:l,name:e.meta.name||e.meta.title||`VRM`,canCorrect:!!o,enhanced:!!o,reset(){e.humanoid.resetNormalizedPose(),e.expressionManager?.resetValues(),s&&s.morphTargetInfluences.fill(0)},update(t){if(g.enhanced&&f(),s?.apply(g.enhanced),n)for(let{node:t}of Object.values(e.humanoid.normalizedHumanBones))t.quaternion.x*=-1,t.quaternion.z*=-1;e.update(t),g.enhanced&&p(),c?.()},dispose(){e.scene.removeFromParent(),a1.deepDispose(e.scene)}};return g}async function e3(e){let t=p4(e),n=new er;n.setURLModifier(e=>{if(!/^(blob:|data:)/i.test(e))throw Error(`Expected an embedded VRM asset`);return e});let r=new ot(n);r.register(e=>new _g(e,{mtoonMaterialPlugin:new mu(e,{materialType:m2})}));let i=await r.parseAsync(e,``);try{return _4(i.userData.vrm,t)}catch(e){throw a1.deepDispose(i.scene),e}}var{clamp:t3,lerp:n3,smoothstep:r3}=H,i3=()=>new U,a3=[`Index`,`Middle`,`Ring`,`Little`],o3=[`Proximal`,`Intermediate`,`Distal`],s3=[`Metacarpal`,`Proximal`,`Distal`],c3=[new U(1,-.1,.27).normalize(),new U(1,.1,-.27).normalize()],l3=[`left`,`right`],u3=[[.66,.76,.47],[.79,.91,.57],[.96,1,.67],[1.14,1.22,.78]],d3=[1.074,1.099,.734];function f3(e,t,n,r){for(let i=0;i<4;i++)for(let a=0;a<3;a++)e(t+a3[i]+o3[a])?.rotation.set(0,0,-n*r*u3[i][a],`ZYX`)}function p3(e,t={},n={},r=1){let i=e=>e?.length===21&&e.every(e=>Number.isFinite(e.x+e.y+e.z)),a=e.filter(e=>i(e.points)&&i(e.world)).slice(0,2),o=(e,t)=>Math.hypot((e.x-t.x)*r,e.y-t.y);function s(e,r){let i=e.points[0],a=t[r],s=n[r],c=e.label===`Right`!=(r===`left`);return(a?Math.min(.45,o(i,a)):.22)+(s?.7*Math.min(.28,o(i,s.p)):.1)+(c?.18*e.score:0)}let[c,l]=a;if(!c)return{};let u=s(c,`right`)+(l?s(l,`left`):0)<s(c,`left`)+(l?s(l,`right`):0);return l?u?{right:c,left:l}:{left:c,right:l}:u?{right:c}:{left:c}}function m3(e,t){let n=i3().add(e[5]).addScaledVector(e[9],2).add(e[13]).add(e[17]).multiplyScalar(.2).sub(e[0]),r=i3().subVectors(e[5],e[17]).cross(n).multiplyScalar(t);if(n.lengthSq()<1e-8||r.lengthSq()<1e-12)return null;n.normalize(),r.normalize();let i=i3().crossVectors(n,r).multiplyScalar(t);return{local:e.map(t=>{let a=i3().subVectors(t,e[0]);return new U(a.dot(n),a.dot(r),a.dot(i))}),rotation:new I().setFromRotationMatrix(new P().makeBasis(n.multiplyScalar(t),r,i))}}function h3(e,t,n){let r=(e,t)=>e.map(e=>new U(-e.x*t,-e.y,-e.z*t)),i=m3(r(e.points,n),t),a=m3(r(e.world,1),t);if(!i||!a)return null;let o=(e,t)=>i3().subVectors(e[t+1],e[t]),s=(e,t)=>{let n=o(e,t),r=o(e,t+1),i=o(e,t+2);return[Math.atan2(-n.y,n.x),n.angleTo(r),r.angleTo(i),Math.atan2(n.z,Math.hypot(n.x,n.y))]},c=a3.map((e,t)=>{let n=5+4*t,r=s(a.local,n),o=s(i.local,n),c=n3(r[1],o[1],.23),l=r3(c,.28,1.46),u=t3(n3(t3(.8*r[0]+.2*o[0],0,1.1),[1.22,1.37,1.41,1.43][t],.98*l),.025,1.44),d=t3(c*1.1,.035,t?1.65:1.53),f=t3(.3*r[2]+.49*d,.025,t?1:.89),p=[.072,.01,-.038,-.115][t];return{a:u,b:d,c:f,fan:t3(n3(o[3],r[3],.35)-p,-.31,.31)*(1-l)+l*(-p*(t?.72:.15))}}),l=o(a.local,1),u=o(a.local,2),d=o(a.local,3),f=r3((l.angleTo(u)+u.angleTo(d)-.45)/1.18,.18,.92),p=a.local[5].distanceTo(a.local[17]),m=(a.local[4].z-a.local[5].z)/p,h=t3(.32*(Math.atan2(l.z,l.x)-.49)+.72*m,.08,.64),g=e=>e[4].distanceTo(e[8])/e[5].distanceTo(e[17]),_=Math.max(g(a.local),g(i.local)),v=r3(c[0].b,1.25,1.5)*r3(c[1].b,1,1.5);return{digits:c,fold:f,opening:h,pinch:(1-r3(_,.095,.34))*(1-v),rotation:i.rotation.slerp(a.rotation,.32)}}function g3(e,t,n,r,i,a){let o=r.pinch*a;for(let o=0;o<4;o++){let s=r.digits[o],c=[s.a,s.b,s.c],l=(o?s.fan:n3(s.fan,-.025,r.pinch))*a;for(let s=0;s<3;s++){let u=e(t+a3[o]+o3[s]),d=o?c[s]:n3(c[s],d3[s],r.pinch);u?.rotation.set(0,s?0:-n*l,-n*n3(i*u3[o][s],d,a),`ZYX`)}}let s=r.fold*a,c=4*s*(1-s),l=e=>1-r3(r.digits[e].b*a/1.53,.1,.8),u=l(0)*(.06+.94*l(1))*s,d=r.opening*a*(1-s)+.39*s+.36*c-.21*u,f=1.08*s*(2-s)-.36*u+.035*s*(1-l(0)),p=(e,t)=>n3(e,t,o),m=.22*o*(1-o);e(t+`Thumb`+s3[0])?.rotation.set(p(.22*s+.08*u,.223),-n*p(d,.458),-n*(p(f,.893)+m),`XYZ`),e(t+`Thumb`+s3[1])?.rotation.set(p(.22*s,.167),n*p(.31*s-.21*c+.13*u,.201),-n*p(.04*s,.031),`XYZ`);let h=e(t+`Thumb`+s3[2]);h?.rotation.set(0,n*p(.85*s-.1*a,.62),0),h?.rotateOnAxis(c3[n===1?0:1],p(.73*s,.569))}function _3(e,t,n){let r=e.parent.getWorldQuaternion(new I).invert().multiply(t),i=2*Math.atan2(r.x,r.w),a=n+Math.atan2(Math.sin(i-n),Math.cos(i-n)),o=new I().setFromAxisAngle(new U(1,0,0),-i),s=new mn().setFromQuaternion(o.multiply(r),`XYZ`);return new mn(t3(a,-1.52,1.42),t3(s.y,-.43,.43),t3(s.z,-.61,.58),`XYZ`)}var e6={fold:1,opening:0,pinch:0,digits:u3.map((e,t)=>({a:1.16+t*.06,b:1.36,c:.85,fan:0}))},t6={fold:0,opening:.12,pinch:0,digits:[.1,.035,-.035,-.11].map(e=>({a:.045,b:.05,c:.046,fan:e}))};function n6(e,t,n,r,i,a){let{weight:o,roll:s,fan:c,fold:l}=r,u=e(t+`Hand`),d=new I().setFromEuler(new mn(s,n*c,-n*.09,`XYZ`)),f=/* @__PURE__ */ new Map;g3(t=>{let n=e(t);return n&&o<1&&f.set(n,n.quaternion.clone()),n},t,n,l?e6:t6,.19-.155*i,1);for(let[e,t]of f)e.quaternion.slerp(t,1-o);return()=>{a?.(),u.quaternion.slerp(d,o)}}function r6(e){let t={};return{sample:function(e,n,r,i){let a={};for(let e of l3)t[e]&&i-t[e].time<380&&(a[e]=t[e]);let o=p3(e,r,a,n);for(let e of l3){let r=o[e];if(!r)continue;let a=h3(r,e===`left`?1:-1,n);if(!a)continue;let s=t[e]??={mix:0};Object.assign(s,{goal:a,time:i,p:r.points[0]})}},drive:function(n,r,i,a,o,s,c,l){let u=t[n];if(!u)return;let d=l&&i-u.time<290,f=1-Math.exp(-a/(.025+o*.11));if(u.mix=n3(u.mix,Number(d),d?f:1-Math.exp(-a/.115)),u.mix<.002&&!d){delete t[n];return}let{goal:p}=u;u.pose||={...p,digits:p.digits.map(e=>({...e})),rotation:p.rotation.clone()};let{pose:m}=u;m.rotation.slerp(p.rotation,f);for(let e of[`fold`,`opening`,`pinch`])m[e]=n3(m[e],p[e],f);for(let e=0;e<4;e++)for(let t of[`a`,`b`,`c`,`fan`])m.digits[e][t]=n3(m.digits[e][t],p.digits[e][t],f);if(g3(e,n,r,m,.19-.155*s,u.mix),u.aim=n3(u.aim??0,Number(!!c&&d),f),!(u.aim<.002))return()=>{let t=e(n+`Hand`),r=_3(t,m.rotation,u.roll??t.rotation.x);u.roll=r.x,t.quaternion.slerp(new I().setFromEuler(r),u.aim)}},reset:()=>{t={}}}}var i6=[[0,0,0,0,0,0,1.303,-.093,.245,0],[.25,.54,.92,0,.25,.31,1.15,.18,.58,.02],[.5,.98,1.92,.39,.51,.52,1.06,.57,.67,.22],[.6,.86,2.04,.73,.68,.69,1.09,.81,.63,.46],[.73,.36,2.05,1.49,.95,.99,1.18,1,.58,.81],[.82,.217,2.05,1.7,1.14,1.105,1.27,1.04,.45,.93],[.9,.185,2.03,1.715,1.26,1.15,1.34,1.05,.34,.98],[1,.11,1.952,1.715,1.4,1.195,1.38,1.045,.28,1]],a6=[[`left`,1],[`right`,-1]],o6=[[`Index`,.105,.164],[`Middle`,.024,.136],[`Ring`,-.058,.153],[`Little`,-.16,.21]],s6=[[-3.12,-72.67,195.63],[-3.07,-58.78,198.88],[-3.06,-54.77,199.3],[-3.06,-48.93,199.37],[-3.11,-41.53,198.7]],c6=.24,{smoothstep:l6,lerp:u6}=H;function d6(e,t){let n=1;for(;n<i6.length-1&&i6[n][0]<e;)n++;let r=i6[n-1],i=i6[n],a=i6[n-2],o=i6[n+1],s=i[0]-r[0],c=(e-r[0])/s;for(let e=1;e<r.length;e++){let n=a?(i[e]-a[e])/(i[0]-a[0]):0,l=o?(o[e]-r[e])/(o[0]-r[0]):0;t[e]=u6(r[e],i[e],c*c*(3-2*c))+s*c*(1-c)*(n*(1-c)-l*c)}}function f6(e){let{bone:t,setArm:n}=e,r=t(`hips`),i=new U,a=new I,o=new I,s=new mn,c=r.position.clone(),l=new U,u=[],d=l4(!0,s6),f=a6.map(([e])=>t(e+`Foot`)),p=Object.values(e.vrm.humanoid.normalizedHumanBones).map(({node:e})=>[e,new I]);return(e,m)=>{let h=l6(e,0,c6);if(h<1){l.copy(r.position);for(let[e,t]of p)t.copy(e.quaternion)}for(let[e]of p)e.quaternion.identity();d6(e,u);let[,g,_,,v,y,b,x,S,C]=u,w=Math.max(0,u[3]);r.position.copy(c),r.rotation.x=v;let T=l6(e,.48,1);t(`spine`).rotation.x=(y-v)*.48-.02*T,t(`chest`).rotation.x=(y-v)*.32+.095*T,t(`upperChest`).rotation.x=(y-v)*.2-.075*T;let E=y-1.14*Math.tanh(y/1.14)+m.pitch*.52;t(`neck`).rotation.set(-.45*y,m.yaw*.23,m.roll*.18,`YXZ`),t(`head`).rotation.set(E-.55*y-.24*T,m.yaw*.55,m.roll*.46,`YXZ`);for(let[r,i]of a6){t(r+`UpperLeg`).rotation.set(-g-v,0,i*.052*l6(e,0,.6),`XZY`),t(r+`LowerLeg`).rotation.x=_,t(r+`Foot`).rotation.x=w-_+g,n(r,i,b,x,S,0,0,0,1-l6(e,0,.35),0);let c=t(r+`Hand`);o.setFromEuler(s.set(0,-i*1.49,-i*.063,`YXZ`)),o.premultiply(c.parent.getWorldQuaternion(a).invert()),c.quaternion.slerp(o,C);for(let[e,n,a]of o6)t(r+e+`Proximal`).rotation.set(0,-i*n,-i*a);t(r+`ThumbMetacarpal`).rotation.set(0,-i*.19,i*.005)}if(f[0].getWorldPosition(i),r.position.z+=.183+.075*Math.sin(w)-.194*Math.cos(w)-i.z,h<1){r.position.lerp(l,1-h);for(let[e,t]of p)e.quaternion.slerp(t,1-h)}r.position.y+=u6(.002,8e-4,C)-Math.min(d(f[0],0),d(f[1],1))}}var{sin:X,cos:Z,PI:p6}=Math;function m6(e,t){let n=Math.min(t*(e.length-1),e.length-1),r=Math.min(Math.floor(n),e.length-2),i=n-r,a=e[Math.max(0,r-1)],o=e[r],s=e[r+1],c=e[Math.min(e.length-1,r+2)];return o.map((e,t)=>e+.5*i*(s[t]-a[t]+i*(2*a[t]-5*e+4*s[t]-c[t]+i*(3*(e-s[t])+c[t]-a[t]))))}function h6(){let e=new rr;e.name=`Santa hat`;let t=new nn({color:0xc6172d,roughness:.86,vertexColors:!0}),n=new nn({color:0xfff8ed,roughness:.98,vertexColors:!0}),r=85,i=()=>(r=16807*r%0x7fffffff)/0x7fffffff-.5;function a(t,n,r,i){let a=new L,o=[],s=[],c=[];for(let e=0;e<=n;e++)for(let r=0;r<t;r++){let[a,l,u,d]=i(2*p6*r/t,e/n);o.push(a,l-1592,u-19),s.push(d,d,d);let f=e*t+r,p=e*t+(r+1)%t;e&&c.push(f-t,f,p-t,p-t,f,p)}a.setAttribute(`position`,new gn(o,3)),a.setAttribute(`color`,new gn(s,3)),a.setIndex(c),a.computeVertexNormals();let l=new pn(a,r);l.castShadow=l.receiveShadow=!0,e.add(l)}let o=[[-105,1761,105,1761,32,130],[-107,1800,108,1797,33,128],[-103,1828,105,1826,34,112],[-92,1857,100,1851,36,99],[-76,1882,96,1871,38,86],[-53,1907,96,1886,40,74],[-23,1932,101,1891,41,61],[15,1951,107,1890,43,51],[58,1959,111,1884,47,43],[99,1953,113,1875,50,36],[133,1931,115,1864,55,30],[151,1896,120,1854,61,24],[156,1864,130,1842,69,16],[152,1837,140,1830,76,7],[148,1823,147,1823,78,1]];a(96,62,t,(e,t)=>{let[n,r,a,s,c,l]=m6(o,t),u=X(e*5+4*t)+.53*X(e*9-8*t)+.25*X(e*15+2*t),d=X(54*t+2.1*Z(e)+.8*X(4*e))*Math.exp(-((t-.18)**2)/.019),f=1+.031*u+.037*d;return[(n+a+(a-n)*Z(e)*f)/2,(r+s+(s-r)*Z(e)*f)/2+3*u*(1-t)+20*X(e)*Math.max(0,1-4*t),c+X(e)*l*f,.91+.043*u+.052*d+.045*i()]});let s=[[79,102,-18],[96,123,-25],[108,135,-24],[115,141,-16],[117,142,-4],[116,141,11],[112,137,20],[104,130,24],[92,115,19]];return a(216,32,n,(e,t)=>{let[n,r,a]=m6(s,t),o=1.35*i()+.7*X(39*e+7*t)+.62*Z(23*e-5*t);return[(n+o)*Z(e),1766+a+17*X(e)-5*Z(e)+1.6*Z(4*e)+o,33+(r+o)*X(e),.87+.13*i()+.038*o]}),a(96,54,n,(e,t)=>{let n=(t-.5)*p6,r=35+2.7*i()+X(13*e+17*t)*Z(n)+1.4*Z(7*e-23*t)*Z(n);return[148+r*Z(e)*Z(n),1815+r*X(n),80+r*X(e)*Z(n),.89+.16*i()]}),e}function g6(e){let t=e.vrm.humanoid.getRawBoneNode(`head`);t.updateWorldMatrix(!0,!1);let n=t.matrixWorld.clone().invert(),r=t.getWorldPosition(new U),i=e.frame?(e.frame.top-r.y)/224:.001,a;return e=>{!a&&e===`santa`&&(a=h6(),a.scale.setScalar(i),a.position.copy(r),a.applyMatrix4(n),t.add(a)),a&&(a.visible=e===`santa`)}}function _6(e,t=`guide`){let n=e.length-1;for(let r=1;r<n;r++){let i=e[r];i[t].lerpVectors(e[0][t],e[n][t],r/n),i.push=0}for(let r=0;r<10;r++){let i=0;for(let a=1;a<n;a++){let o=r%2?n-a:a,s=e[o],c=Math.max(-s.push,s.floor-s[t].dot(s.dir));if(!(Math.abs(c)<.001)){i=Math.max(i,Math.abs(c)),s.push+=c;for(let n=1;n<=o;n++)e[n][t].addScaledVector(s.dir,c*n/o);for(let r=o+1;r<n;r++)e[r][t].addScaledVector(s.dir,c*(n-r)/(n-o))}}if(i<.005)break}}function eb(e,t,n,r){let i=e.length-1,a=new U,o=new U,s=new U,c=new U,l=[];for(let t of e)t.wings&&(l.push(t.a,t.b,t.c,...t.wings),t.left=new U,t.right=new U);function u(r,s,c){let l=e[0],u=e[i];l[r].copy(l.guide).addScaledVector(o.crossVectors(t.normal,a).normalize(),c),u[r].copy(u.guide).addScaledVector(o.crossVectors(n.normal,a).normalize(),c);for(let t of e)t.floor=t.dir.dot(t[s])+t.pad+1;_6(e,r)}function d(t){u(`left`,`a`,-t),u(`right`,`c`,t);for(let t of e){let e=Math.min(t.dir.dot(c.subVectors(t.left,t.a)),t.dir.dot(c.subVectors(t.right,t.c)));t.cross.lerp(c.subVectors(t.right,t.left).normalize(),H.smoothstep(e,1,10)).normalize(),t.guide.lerpVectors(t.left,t.right,.5)}for(let n=1;n<i;n++){let r=e[n];a.subVectors(e[n+1].guide,e[n-1].guide).normalize(),o.copy(r.cross).projectOnPlane(a).normalize(),s.crossVectors(a,o);let i=0;for(let e of l){c.subVectors(e,r.guide);let n=Math.abs(c.dot(a)),l=Math.abs(c.dot(o));if(n>=19||l>=t+12)continue;let u=(1-H.smoothstep(n,11,19))*(1-H.smoothstep(l,t+4,t+12));i=Math.max(i,u*(c.dot(s)+r.pad+1))}r.floor=Math.max(r.dir.dot(r.b)+r.pad,r.guide.dot(r.dir)+i)}}return()=>{if(a.subVectors(e[i].guide,e[0].guide).normalize(),l.length)d(r/2);else for(let o=0;o<=i;o++){let s=e[o];s.cross.lerpVectors(t.normal,n.normal,o/i).cross(a).normalize(),c.lerpVectors(e[0].guide,e[i].guide,o/i).sub(s.b);let l=Math.max(0,Math.abs(c.dot(s.cross))-r/2);s.floor=s.dir.dot(s.b)+s.pad-l*l/r}_6(e)}}function tb(e,t,n){let r=n?e[0].guide.distanceTo(e.at(-1).guide):0;for(let t=1;t<e.length;t++)r+=e[t-1].guide.distanceTo(e[t].guide);return H.clamp(Math.sqrt(t/r),.88,1.18)}function nb(e,t){let n=e.length,r=+!t,i=t?n-1:n-2;for(let a=0;a<22;a++){let o=0;for(let s=r;s<=i;s++){let c=a%2?i+r-s:s,{guide:l,b:u,dir:d,pad:f}=e[c],p=e[c?c-1:n-1].guide,m=e[c+1===n?0:c+1].guide,h=(p.x+m.x)*.5-l.x,g=(p.y+m.y)*.5-l.y,_=(p.z+m.z)*.5-l.z,v=h*d.x+g*d.y+_*d.z,y=l.dot(d)-u.dot(d),b=.04,x=t?0:1.48/1.04,S=Math.max(f-y,1.48*v)-x*(v-b*y),C=x*(h+b*(u.x-l.x))+S*d.x,w=x*(g+b*(u.y-l.y))+S*d.y,T=x*(_+b*(u.z-l.z))+S*d.z;l.x+=C,l.y+=w,l.z+=T,o=Math.max(o,C*C+w*w+T*T)}if(o<1e-4)break}}var Q=()=>new U,rb=(e,t,n)=>e+128*(t+128*n),ib=e=>Math.floor(e/32);function ab(e,t){let{attributes:n,index:r,morphAttributes:i}=e.geometry,{skinIndex:a,skinWeight:o,position:s}=n,c=e.morphTargetInfluences,l=e.skeleton,u=/* @__PURE__ */ new Map,d=[],f=/* @__PURE__ */ new Map,p=Q(),m=Q(),h=Q(),g=Q(),_=Q();function v(e,n){return t?n.fromArray(t,e*8):n.fromBufferAttribute(s,e),n.multiplyScalar(1e3)}for(let e=0;e<r.count;e+=3){if(v(r.array[e],p),p.y<300||p.y>1560||Math.abs(p.x)>390)continue;v(r.array[e+1],m),v(r.array[e+2],h),p.add(m).add(h).multiplyScalar(1/3);let t=rb(ib(p.x),ib(p.y),ib(p.z));f.has(t)||f.set(t,[]),f.get(t).push(e)}function y(e){if(!u.has(e)){let n=[];if(t)for(let r=t[8*e+3];r<t[8*e+7];r++)n.push(t[8*r+3],t[8*r],t[8*r+1],t[8*r+2]);else for(let[t,r]of i.position.entries())_.fromBufferAttribute(r,e),_.lengthSq()&&n.push(t,_.x,_.y,_.z);u.set(e,{i:e,pos:Q(),base:v(e,Q()).multiplyScalar(.001),shapes:n})}return u.get(e).pos}let b=new ni(p,m,h),x=Q(),S=Q(),C=Q();return{sample:function(e){let t=ib(e.x),n=ib(e.y),i=ib(e.z),a=1/0,o,s=Q(),c=Q(),l=Q();for(let u=t-1;u<=t+1;u++)for(let t=n-1;t<=n+1;t++)for(let n=i-1;n<=i+1;n++){let i=f.get(rb(u,t,n));if(i)for(let t of i){v(r.array[t],p),v(r.array[t+1],m),v(r.array[t+2],h),b.closestPointToPoint(e,g);let n=e.distanceToSquared(g);n>=a||!b.getBarycoord(g,x)||(l.copy(x),a=n,o=t,s.copy(g),b.getNormal(c))}}if(o===void 0)throw Error(`Cannot fit harness to this suit`);let u=Q();return d.push({pos:u,weights:l,a:y(r.array[o]),b:y(r.array[o+1]),c:y(r.array[o+2])}),{base:s,normal:c,pos:u}},update:function(){e.updateWorldMatrix(!0,!1),l.getBoneByName(`hips`).updateWorldMatrix(!0,!0),l.update();let t=l.boneMatrices;for(let{i:n,base:r,pos:i,shapes:s}of u.values()){S.copy(r);for(let e=0;e<s.length;e+=4){let t=c[s[e]];t&&S.addScaledVector(_.fromArray(s,e+1),t)}S.applyMatrix4(e.bindMatrix),i.set(0,0,0);for(let e=n*4;e<n*4+4;e++){let n=o.array[e];if(!n)continue;let r=a.array[e]*16;C.set(t[r]*S.x+t[r+4]*S.y+t[r+8]*S.z+t[r+12],t[r+1]*S.x+t[r+5]*S.y+t[r+9]*S.z+t[r+13],t[r+2]*S.x+t[r+6]*S.y+t[r+10]*S.z+t[r+14]),i.addScaledVector(C,n)}i.applyMatrix4(e.bindMatrixInverse).multiplyScalar(1e3)}for(let{pos:e,weights:t,a:n,b:r,c:i}of d)e.copy(n).multiplyScalar(t.x).addScaledVector(r,t.y).addScaledVector(i,t.z)},finish:()=>f.clear()}}var{PI:ob,sin:sb,cos:cb,sqrt:lb}=Math,ub=.145,db=2.35,fb=.4,{smoothstep:pb,lerp:mb}=H,$=(...e)=>new U(...e),hb=(e,t)=>Array.from({length:e},(n,r)=>t(2*ob*r/e));function gb(e,t){let n=e([0,1354,131],[0,.36,1],40),r=e([0,1354,-99],[0,.16,-1],40),i=[];for(let a of[1,-1]){let o=e([a*141,1184,56],[a,-.13,.52],30),s=e([a*139,1036,56],[a,.13,.46],31),c=e([a*175,655,58],[a,-.23,.52],31);i.push(s);let l=e=>e.map(([e,t,n])=>[a*e,t,n]);t(`Shoulder`,46,n,r,l([[56,1409,101],[91,1450,52],[111,1487,20],[118,1498,-14],[114,1487,-50],[90,1450,-81],[55,1411,-99]])),t(`Chest`,44,n,o,l([[52,1293,147],[93,1246,120],[125,1208,81]])),t(`Back`,44,r,o,l([[61,1299,-111],[104,1244,-101],[145,1201,-55],[155,1183,8]])),t(`Flank`,35,o,s,l([[136,1113,54]])),t(`Hip`,33,s,c,l([[154,977,56],[172,897,54],[192,791,52],[188,718,55]])),t(`Thigh`,43,c,c,l([[151,654,82],[113,653,99],[52,652,86],[24,652,51],[17,652,5],[36,653,-44],[97,654,-66],[154,655,-49],[182,655,4]])),t(`Calf`,40,null,null,l(hb(16,e=>[141+63*cb(e),376,-24+68*sb(e)]))),t(`Arm`,40,null,null,l(hb(16,e=>[317-5*cb(e)-5*sb(e),1415+53*cb(e),5+64*sb(e)])))}t(`Belt`,45,i[0],i[1],[[97,1036,98],[0,1036,126],[-97,1036,98]]),t(`Belt`,45,i[0],i[1],[[153,1040,-8],[119,1052,-66],[67,1074,-87],[0,1091,-73],[-67,1074,-87],[-119,1052,-66],[-153,1040,-8]])}function _b(e,t,n,r){let i=$(...t),a=$(...n).normalize(),o=$().crossVectors($(0,1,0),a).normalize(),s=$().crossVectors(a,o),c=hb(16,t=>({c:cb(t),s:sb(t),p:e(i.clone().addScaledVector(o,r*cb(t)).addScaledVector(s,r*sb(t))).pos})),l=$(),u=new P,d=$();return{r,centre:i,origin:l,normal:a,update:function(){o.set(0,0,0),s.set(0,0,0),l.set(0,0,0);for(let{p:e,c:t,s:n}of c)o.addScaledVector(e,t),s.addScaledVector(e,n),l.add(e);l.multiplyScalar(1/c.length),a.crossVectors(o,s).normalize(),o.normalize(),s.crossVectors(a,o);let e=-1/0;for(let{p:t}of c)e=Math.max(e,t.dot(a));return l.addScaledVector(a,e-l.dot(a)+r*ub+9.5),u.makeBasis(o,s,a).scale(d.setScalar(r)).setPosition(l),u},tab:r*ub+db,width:r*fb}}var e8=[[-1,0,0,-1,0],[-1,1,-.5,-.86,.5],[-1,1.85,-1.4,-.38,.93],[-1,2.2,-2.4,-.1,1],[-.55,2.8,0,-.055,1],[0,3.1,0,0,1],[.55,2.8,0,.055,1],[1,2.2,-2.4,.1,1],[1,1.85,-1.4,.38,.93],[1,1,-.5,.86,.5],[1,0,0,1,0],[1,-1,-.4,.8,-.6],[1,-1.9,-1.9,0,-1],[0,-1.9,0,0,-1],[-1,-1.9,-1.9,0,-1],[-1,-1,-.4,-.8,-.6]],t8=e8.length,n8=8;function r8(e,t){let n=e.getBoneByName(`upperChest`),r=e.getBoneByName(t+`UpperArm`),i=e.getBoneByName(t+`LowerArm`),a=$(),o=new P,s=$(),c=new P,l=$();return{rotation:c,position:l,raised:0,update(){l.setFromMatrixPosition(n.matrixWorld).multiplyScalar(1e3),c.extractRotation(n.matrixWorld),o.copy(c).transpose(),a.setFromMatrixPosition(i.matrixWorld).sub(s.setFromMatrixPosition(r.matrixWorld)).transformDirection(o),this.raised=pb(a.y,.16,.7);let e=pb(a.z,.22,.93),t=pb(a.y,-.32,.65);return Math.min(1,t+e*(.38+.48*t))}}}function i8(e,t,n,r,i,a,o){let s=n===`Shoulder`?r8(t,o[0][0]>0?`left`:`right`):null,c=$(0,1313,-11),l={Arm:6.7,Belt:7.6,Back:5.9}[n]??4.6,u=n===`Chest`||n===`Flank`||n===`Hip`,d=!i,f=o.map(e=>$(...e));d||(f.unshift(i.centre),f.push(a.centre));let p=new dr(f,d),m=p.getLength(),h=d?0:i.r+6,g=d?m:m-a.r-6,_=Math.ceil((g-h)/9),v=[];for(let t=0;t<(d?_:_+1);t++){let i=mb(h,g,t/_),a=e(p.getPointAt(i/m)),o=p.getTangentAt(i/m),c=$().crossVectors(a.normal,o).normalize(),u=e(a.base.clone().addScaledVector(c,-r/2)),d=e(a.base.clone().addScaledVector(c,r/2)),f=s?pb(a.base.y,1395,1481):0,y=a.base.z+12,b=s?$(Math.sign(a.base.x)*(110-.003*y*y),1536-.0075*y*y,a.base.z):null,x=n===`Chest`?[-r,r].map(t=>e(a.base.clone().addScaledVector(c,t)).pos):null;v.push({wings:x,cap:f,ridge:b,pad:l+f*4.3,p:a.pos,l:u.pos,r:d.pos,a:$(),b:$(),c:$(),guide:$(),dir:$(),cross:$(),s:i})}let y=u?eb(v,i,a,r):null,b=v.length+(d?0:18),x=$(),S=$(),C=$(),w=$(),T=$(),E=$(),D=$(),O=$(),k=$(),ee=[i,a].map(e=>e&&{ring:e,axis:$(),width:$()});function A(e){return v[d?(e+_)%_:H.clamp(e,0,_)]}function te(e,t,n){n.copy(v[e][t]).multiplyScalar(.5),n.addScaledVector(A(e-1)[t],.25),n.addScaledVector(A(e+1)[t],.25)}function ne(e,t,r){let{ring:o,axis:s,width:c}=e;s.subVectors(v[t].b,o.origin).projectOnPlane(o.normal).normalize(),(n===`Hip`||n===`Flank`)&&(T.subVectors(r>0?a.origin:i.origin,o.origin).projectOnPlane(o.normal).normalize(),s.angleTo(T)<=.54?s.copy(T):s.applyAxisAngle(o.normal,Math.sign(o.normal.dot(O.crossVectors(s,T)))*.54)),c.crossVectors(o.normal,s).multiplyScalar(r)}function j(e,t,n,r){let{ring:i,axis:a,width:o}=e,s=-ob*n/n8;D.copy(i.normal).multiplyScalar(cb(s)).addScaledVector(a,sb(s));for(let[e,n,s,c,l]of e8){let u=e*(i.width+s);E.copy(i.origin).addScaledVector(a,lb(i.r**2-u*u)).addScaledVector(o,u).addScaledVector(D,i.tab+n*.79),k.copy(D).multiplyScalar(l).addScaledVector(o,c).normalize(),r(t++,E,k)}}return{count:b,loop:d,update:function(e){for(let e=0;e<v.length;e++){let t=v[e];te(e,`l`,t.a),te(e,`p`,t.b),te(e,`r`,t.c)}if(!d){ne(ee[0],Math.min(3,_),1),ne(ee[1],Math.max(0,_-3),-1);for(let t=0;t<=n8;t++)j(ee[0],t*t8,n8-t,e),j(ee[1],(b-1-t)*t8,n8-t,e)}let t=s?.update()??0,n=pb(t,.16,.67);if(t)for(let e of v){let{a:i,b:a,c:o}=e,l=t*e.cap;if(l){let t=1-pb(Math.abs(e.ridge.z+12),28,76);T.copy(e.ridge).sub(c),T.y-=n*(19-s.raised*(7+11*pb(e.ridge.z,0,47))),T.applyMatrix4(s.rotation),a.lerp(T.add(s.position),l),O.set(Math.sign(e.ridge.x),-.28*t*(1-s.raised),0).normalize().applyMatrix4(s.rotation),O.dot(T.subVectors(o,i))<0&&O.negate(),i.lerp(T.copy(a).addScaledVector(O,-r/2),l),o.lerp(T.copy(a).addScaledVector(O,r/2),l)}}for(let e=0;e<v.length;e++){let t=v[e],{a:n,b:r,c:i,dir:a,guide:o,cross:s}=t;x.subVectors(A(e+1).b,A(e-1).b).normalize(),s.subVectors(i,n).projectOnPlane(x).normalize(),a.crossVectors(x,s).normalize(),o.copy(r).addScaledVector(a,t.pad)}if(!d)for(let e=0;e<2;e++){let{ring:t,axis:n}=ee[e];v[e?_:0].guide.copy(t.origin).addScaledVector(n,t.r+6).addScaledVector(t.normal,t.tab)}y?y():nb(v,d);let i=tb(v,g-h,d);for(let n=0;n<v.length;n++){let{a,b:o,c:s,s:c,guide:l,cross:f,dir:p}=v[n];x.subVectors(A(n+1).guide,A(n-1).guide).normalize(),S.copy(f).multiplyScalar(2).add(A(n-1).cross).add(A(n+1).cross),S.projectOnPlane(x).normalize(),C.crossVectors(x,S).normalize();let m=u?0:H.clamp(a8(a,s,o,p),-3,0),_=r*.5*i*(1-.24*v[n].cap*t),y=u?0:Math.max(0,Math.max(a.dot(C),s.dot(C))-l.dot(C)-m+3.7);w.copy(l).addScaledVector(C,y);let b,D=0;if(!d){let e=c-h<g-c;b=ee[+!e],D=1-pb((e?c-h:g-c)/(i*i),-4,u?38:28)}let te=D?mb(_,b.ring.width,D):_,ne=(d?n:n+n8+1)*t8;for(let[t,n,r,a,o]of e8){let s=t*(te+r),c=s/_;if(E.copy(w).addScaledVector(S,s).addScaledVector(C,n*i+m*c*c),k.copy(C).multiplyScalar(o).addScaledVector(S,a-o*2*m*c/_),D){let{ring:e,axis:t,width:r}=b;T.copy(l).addScaledVector(t,lb(e.r**2-s*s)-e.r).addScaledVector(r,s).addScaledVector(e.normal,n*.79),E.lerp(T,D),O.copy(e.normal).multiplyScalar(o).addScaledVector(r,a),k.lerp(O,D)}e(ne++,E,k.normalize())}}}}}function a8(e,t,n,r){return(e.dot(r)+t.dot(r))*.5-n.dot(r)}function o8(e,t){let n=ab(e,t),r=[],i=[],a=[],o=new rr;o.name=`Silicone harness`,o.scale.setScalar(.001);let s=0;gb(function(...e){let t=_b(n.sample,...e);return r.push(t),t},function(t,...r){let o=i8(n.sample,e.skeleton,t,...r),c=s;i.push({first:c,update:o.update});for(let e=0;e<o.count-+!o.loop;e++){let t=s+e*t8,n=s+(e+1)%o.count*t8;for(let e=0;e<t8;e++){let r=(e+1)%t8;a.push(t+e,n+e,t+r,n+e,n+r,t+r)}}if(!o.loop){let e=s+(o.count-1)*t8;for(let t=1;t<t8-1;t++)a.push(s,s+t,s+t+1,e,e+t+1,e+t)}s+=o.count*t8}),n.finish();let c=new L,l=()=>new z(new Float32Array(s*3),3).setUsage(fn),u=l(),d=l();c.setAttribute(`position`,u),c.setAttribute(`normal`,d),c.setIndex(a);let f=new pn(c,new A({color:1315605,roughness:.16,ior:1.58,clearcoat:1,clearcoatRoughness:.115})),p=new mt(new sr(1,ub,12,56),new nn({color:0xe5e3df,roughness:.18,metalness:.94}),r.length);f.name=`Gloss black silicone`,p.name=`Polished iron`,p.geometry.addEventListener(`dispose`,()=>p.dispose());for(let e of[f,p])e.castShadow=e.receiveShadow=!0,e.frustumCulled=!1,o.add(e);let m=0;function h(e,t,n){u.setXYZ(m+e,t.x,t.y,t.z),d.setXYZ(m+e,n.x,n.y,n.z)}return{group:o,update:function(){n.update();for(let e=0;e<r.length;e++)p.setMatrixAt(e,r[e].update());p.instanceMatrix.needsUpdate=!0;for(let e of i)m=e.first,e.update(h);u.needsUpdate=d.needsUpdate=!0}}}function s8(e,t,n=.055){let r=t-n;return e<=r?e:r+n*Math.tanh((e-r)/n)}function c8(e){return typeof OffscreenCanvas<`u`?new OffscreenCanvas(e,e):Object.assign(document.createElement(`canvas`),{width:e,height:e})}function l8(){let e=c8(256),t=e.getContext(`2d`),n=t.createRadialGradient(128,128,0,128,128,128);n.addColorStop(0,`#24232955`),n.addColorStop(.5,`#24232923`),n.addColorStop(1,`#24232900`),t.fillStyle=n,t.fillRect(0,0,256,256);let r=new pn(new un(.93,.59),new fr({map:new hr(e),transparent:!0,depthWrite:!1}));return r.rotation.x=-Math.PI/2,r}async function u8(e,t,n,r,i){let a=typeof document>`u`;if(a&&!navigator.gpu)throw Error(`No worker WebGPU support`);let o=new E({canvas:e,antialias:!0,alpha:!0});await o.init();let{backend:s}=o,c=!!s.isWebGPUBackend,l=new ir,u=new ar(14,1,.01,100),d=l8(),f=new mt(new un(1,1),d.material,8);f.frustumCulled=!1,f.visible=!1,l.add(f);let p=new U,m=new U,h=new P,g=d.quaternion,_=new I,v=new U(0,1,0);function y(){if(f.visible=d.visible&&x.canCorrect,!f.visible)return;let e=x.bone(`hips`).getWorldPosition(p),t=x.bone(`upperChest`).getWorldPosition(m);d.position.lerpVectors(e,t,.5).setY(.002);let n=Math.abs(t.x-e.x),r=Math.abs(t.z-e.z);d.scale.set(1+n+.35*r,1+3*r,1);let i=0;function a(e,t,n,r,a){let o=x.bone(e);if(!o)return;o.getWorldPosition(p);let s=1-H.smoothstep(p.y-t,.005,.12);s&&(a&&(x.bone(a).getWorldPosition(m),_.setFromAxisAngle(v,Math.atan2(p.x-m.x,p.z-m.z)).multiply(g)),h.compose(p.setY(.001),a?_:g,m.set(n*s,r*s,1)),f.setMatrixAt(i++,h))}for(let e of[`left`,`right`])a(e+`MiddleProximal`,.028,.27,.41,e+`Hand`),a(e+`LowerLeg`,.069,.34,.34),a(e+`Foot`,.078,.25,.25),a(e+`Toes`,.052,.26,.3,e+`Foot`);f.count=i,f.instanceMatrix.needsUpdate=!0}let b,x,S,C=r6(e=>x.bone(e));o.onDeviceLost=i;function w(){o.onDeviceLost=()=>{},a1.deepDispose(l),b?.dispose(),o.dispose(),c?(s.context.unconfigure(),s.device.destroy()):s.gl.getExtension(`WEBGL_lose_context`)?.loseContext()}if(n.aborted||a&&!c)throw w(),n.throwIfAborted(),Error(`Worker WebGPU initialization failed`);n.addEventListener(`abort`,w,{once:!0}),await ui(n),b=iv(o,l,t);let T=a?si(s.device.queue):null;l.add(d),l.onBeforeRender=()=>x.prepareDraw?.();function D(e=`stand`,t=0,n=!1){let{bone:r,expr:i,setArm:a}=x;if(x.reset(),e!==`T`){for(let[i,o]of[[`left`,1],[`right`,-1]]){let s=e===`wave`&&o===1,c=n?s8(oi.swing,1.25):oi.swing;a(i,o,s?.632:c,s?.33:oi.lift,s?1.91:oi.flex,+!!s,+!!s,s?.3*Math.sin(t*6):0,+!s),f3(r,i,o,s?.05:.19)}e===`wave`&&(i(`happy`,.66),r(`head`).rotation.z=-.095),e===`blink`&&i(`blink`,1),e===`talk`&&i(`aa`,1),e===`turn`&&(r(`head`).rotation.set(.17,.47,-.06),r(`neck`)?.rotation.set(0,.21,0))}x.update(0)}function O({tabletop:e,head:t,lean:n,sy:r,sp:i,follow:a,joints:o,legs:s,arms:c,hands:l,now:u,dt:d,ease:f},p){let{bone:m,fitArm:h}=x;if(x.reset(),l.sample&&C.sample(...l.sample),!e||e<.24||!x.tabletop){gi(m,t,n,r,i,a,o),p&&(s=s.map(e=>({...e,open:-s8(-e.open,.035,.02)}))),x.setLegs(s,o?r+o.waist:0);for(let{side:e,s:t,down:n,forward:r,bend:i,plane:a,up:s,wave:g,rest:_,turn:v,tracked:y,glove:b}of c){f3(m,e,t,.19-.155*s);let c=C.drive(e,t,u,d,f,s,y,l.ready),x=b?n6(m,e,t,b,s,c):c;h(e,t,p?s8(n,1.25):n,r,i,a,s,g,_,v,x,o?.shoulders,p?.021:0)}h.separate?.()}e&&x.tabletop?.(e,t),x.driveFace(t.expressions),x.update(d)}function k(){return[`leftUpperArm`,`rightUpperArm`].map(e=>x.bone(e).getWorldPosition(new U).toArray())}function ee(){let{frame:t}=x,n=t?.head.clone()??new U(0,1.714,.05);t&&(n.y+=(t.top-n.y)*.22);let r=t?Math.max(t.height*.24,2.3*(t.top-t.head.y)):.49,i=-n.applyMatrix4(u.matrixWorldInverse).z;n.applyMatrix4(u.projectionMatrix);let a=Math.min(e.width,e.height,r*e.height*u.projectionMatrix.elements[5]/(2*i)),o=(1+n.x)*e.width/2-a/2,s=(1-n.y)*e.height/2-a/2,c=c8(132).getContext(`2d`);return c.drawImage(e,o,s,a,a,0,0,132,132),c}return{load:async function(e){r(`正在准备骨骼和表情…`);let t=await e.arrayBuffer();n.throwIfAborted();let i=await e3(t),s=x;try{if(c&&s){let e=/* @__PURE__ */ new Set;i.vrm.scene.traverse(t=>{if(t.isMesh)for(let n of[t.material].flat())e.add(n)});let t=i.vrm.scene.uuid;for(let n of e){let e=n.customProgramCacheKey.bind(n);n.customProgramCacheKey=()=>e()+`:`+t}}await ui(n);let e=i.vrm.scene.getObjectByName(`Suit`),t=i.canCorrect&&i.version===`1.0`&&e.geometry.attributes.position.count===49359,d=await ov(o,i,n),f;i.fitHarness=n=>{t&&(n&&!f&&(f=o8(e,d),e.add(f.group)),f&&(f.group.visible=n),n&&f.update())},n.throwIfAborted(),r(`正在准备预览材质…`),s?.vrm.scene.removeFromParent(),x=i,x.wear=g6(x),t&&(x.tabletop=f6(x)),l.add(x.vrm.scene),D(),u.position.set(0,1.42,4.3);let p=s?0:await T;await fi(o,l,u,n,{remote:a,queueMs:p}),n.throwIfAborted();let{name:m,version:h,enhanced:g,canCorrect:_,frame:v}=x,y={name:m,version:h,enhanced:g,canCorrect:_,canWearHarness:t,canTabletop:!!x.tabletop,frame:v,webgpu:c,shoulders:k(),hasTongue:!!x.vrm.expressionManager?.getExpression(`tongueOut`)};return S=void 0,C.reset(),s?.dispose(),y}catch(e){throw i.dispose(),(x=s)&&!n.aborted&&l.add(x.vrm.scene),e}},draw:async function({width:t,height:n,ratio:r,position:i,rotation:a,fov:c,shadow:f,enhanced:p,motion:m,mode:h,hat:g=`none`,harness:_=!1}){(e.width!==Math.floor(t*r)||e.height!==Math.floor(n*r))&&o.setDrawingBufferSize(t,n,r),u.position.fromArray(i),u.quaternion.fromArray(a),u.fov=c,u.aspect=t/n,u.updateProjectionMatrix();let{frame:v}=x;d.visible=f,d.position.set(v?.centre.x??0,(v?.bottom??0)+.002,v?.centre.z??0),d.scale.setScalar(v?v.height/1.87:1),x.enhanced=p,x.wear(g),m?O(m,_):h!==void 0&&D(h,0,_),y(),x.fitHarness(_),o.render(l,u);let b=S!==g&&!m?.tabletop?ee():null;return b&&(S=g),await s.device?.queue.onSubmittedWorkDone(),{shoulders:k(),image:b?.getImageData(0,0,132,132)}},get vrm(){return x?.vrm}}}export{u8 as createStage};