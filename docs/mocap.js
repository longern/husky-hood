import{$ as e,A as t,At as n,B as r,Bt as i,C as a,Ct as o,D as s,Dt as c,E as l,Et as u,F as d,Ft as f,G as p,H as m,Ht as h,I as g,It as _,J as v,K as y,L as b,Lt as x,M as S,Nt as C,O as w,Ot as T,Pt as E,Q as D,R as O,S as ee,St as k,T as A,V as te,Vt as j,W as ne,X as re,Y as ie,Z as ae,_ as oe,_t as M,at as N,b as se,bt as P,c as ce,ct as F,d as I,dt as le,et as L,f as ue,ft as de,g as fe,gt as pe,ht as R,i as me,it as he,j as ge,jt as _e,k as et,kt as z,l as tt,lt as B,m as V,mt as nt,n as rt,nt as H,o as it,ot as U,p as at,pt as ot,q as st,r as W,rt as ct,s as lt,t as ut,tt as dt,u as ft,ut as pt,v as mt,vt as ht,wt as gt,x as _t,xt as G,y as en,yt as tn,zt as nn}from"./chunks/three-De5mEnvF.js";var K={alphahash_fragment:`#ifdef USE_ALPHAHASH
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
}`},q={common:{diffuse:{value:new H(0xffffff)},opacity:{value:1},map:{value:null},mapTransform:{value:new G},alphaMap:{value:null},alphaMapTransform:{value:new G},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new G}},envmap:{envMap:{value:null},envMapRotation:{value:new G},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new G}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new G}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new G},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new G},normalScale:{value:new i(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new G},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new G}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new G}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new G}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new H(0xffffff)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new H(0xffffff)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new G},alphaTest:{value:0},uvTransform:{value:new G}},sprite:{diffuse:{value:new H(0xffffff)},opacity:{value:1},center:{value:new i(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new G},alphaMap:{value:null},alphaMapTransform:{value:new G},alphaTest:{value:0}}},rn={basic:{uniforms:h([q.common,q.specularmap,q.envmap,q.aomap,q.lightmap,q.fog]),vertexShader:K.meshbasic_vert,fragmentShader:K.meshbasic_frag},lambert:{uniforms:h([q.common,q.specularmap,q.envmap,q.aomap,q.lightmap,q.emissivemap,q.bumpmap,q.normalmap,q.displacementmap,q.fog,q.lights,{emissive:{value:new H(0)}}]),vertexShader:K.meshlambert_vert,fragmentShader:K.meshlambert_frag},phong:{uniforms:h([q.common,q.specularmap,q.envmap,q.aomap,q.lightmap,q.emissivemap,q.bumpmap,q.normalmap,q.displacementmap,q.fog,q.lights,{emissive:{value:new H(0)},specular:{value:new H(1118481)},shininess:{value:30}}]),vertexShader:K.meshphong_vert,fragmentShader:K.meshphong_frag},standard:{uniforms:h([q.common,q.envmap,q.aomap,q.lightmap,q.emissivemap,q.bumpmap,q.normalmap,q.displacementmap,q.roughnessmap,q.metalnessmap,q.fog,q.lights,{emissive:{value:new H(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:K.meshphysical_vert,fragmentShader:K.meshphysical_frag},toon:{uniforms:h([q.common,q.aomap,q.lightmap,q.emissivemap,q.bumpmap,q.normalmap,q.displacementmap,q.gradientmap,q.fog,q.lights,{emissive:{value:new H(0)}}]),vertexShader:K.meshtoon_vert,fragmentShader:K.meshtoon_frag},matcap:{uniforms:h([q.common,q.bumpmap,q.normalmap,q.displacementmap,q.fog,{matcap:{value:null}}]),vertexShader:K.meshmatcap_vert,fragmentShader:K.meshmatcap_frag},points:{uniforms:h([q.points,q.fog]),vertexShader:K.points_vert,fragmentShader:K.points_frag},dashed:{uniforms:h([q.common,q.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:K.linedashed_vert,fragmentShader:K.linedashed_frag},depth:{uniforms:h([q.common,q.displacementmap]),vertexShader:K.depth_vert,fragmentShader:K.depth_frag},normal:{uniforms:h([q.common,q.bumpmap,q.normalmap,q.displacementmap,{opacity:{value:1}}]),vertexShader:K.meshnormal_vert,fragmentShader:K.meshnormal_frag},sprite:{uniforms:h([q.sprite,q.fog]),vertexShader:K.sprite_vert,fragmentShader:K.sprite_frag},background:{uniforms:{uvTransform:{value:new G},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:K.background_vert,fragmentShader:K.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new G}},vertexShader:K.backgroundCube_vert,fragmentShader:K.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:K.cube_vert,fragmentShader:K.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:K.equirect_vert,fragmentShader:K.equirect_frag},distanceRGBA:{uniforms:h([q.common,q.displacementmap,{referencePosition:{value:new j},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:K.distanceRGBA_vert,fragmentShader:K.distanceRGBA_frag},shadow:{uniforms:h([q.lights,q.fog,{color:{value:new H(0)},opacity:{value:1}}]),vertexShader:K.shadow_vert,fragmentShader:K.shadow_frag}};rn.physical={uniforms:h([rn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new G},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new G},clearcoatNormalScale:{value:new i(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new G},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new G},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new G},sheen:{value:0},sheenColor:{value:new H(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new G},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new G},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new G},transmissionSamplerSize:{value:new i},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new G},attenuationDistance:{value:0},attenuationColor:{value:new H(0)},specularColor:{value:new H(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new G},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new G},anisotropyVector:{value:new i},anisotropyMap:{value:null},anisotropyMapTransform:{value:new G}}]),vertexShader:K.meshphysical_vert,fragmentShader:K.meshphysical_frag};var an=(1+Math.sqrt(5))/2,on=1/an;-an,-on,-on;var sn=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),J=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),cn=class extends u{constructor(e){super(),this.weight=0,this.isBinary=!1,this.overrideBlink=`none`,this.overrideLookAt=`none`,this.overrideMouth=`none`,this._binds=[],this.name=`VRMExpression_${e}`,this.expressionName=e,this.type=`VRMExpression`,this.visible=!1}get binds(){return this._binds}get overrideBlinkAmount(){return this.overrideBlink===`block`?+(0<this.outputWeight):this.overrideBlink===`blend`?this.outputWeight:0}get overrideLookAtAmount(){return this.overrideLookAt===`block`?+(0<this.outputWeight):this.overrideLookAt===`blend`?this.outputWeight:0}get overrideMouthAmount(){return this.overrideMouth===`block`?+(0<this.outputWeight):this.overrideMouth===`blend`?this.outputWeight:0}get outputWeight(){return this.isBinary?+(this.weight>.5):this.weight}addBind(e){this._binds.push(e)}deleteBind(e){let t=this._binds.indexOf(e);t>=0&&this._binds.splice(t,1)}applyWeight(e){let t=this.outputWeight;t*=e?.multiplier??1,this.isBinary&&t<1&&(t=0),this._binds.forEach(e=>e.applyWeight(t))}clearAppliedWeight(){this._binds.forEach(e=>e.clearAppliedWeight())}};function ln(e,t,n){let r=e.parser.json,i=r.nodes?.[t];if(i==null)return console.warn(`extractPrimitivesInternal: Attempt to use nodes[${t}] of glTF but the node doesn't exist`),null;let a=i.mesh;if(a==null)return null;let o=r.meshes?.[a];if(o==null)return console.warn(`extractPrimitivesInternal: Attempt to use meshes[${a}] of glTF but the mesh doesn't exist`),null;let s=o.primitives.length,c=[];return n.traverse(e=>{c.length<s&&e.isMesh&&c.push(e)}),c}function un(e,t){return J(this,null,function*(){return ln(e,t,yield e.parser.getDependency(`node`,t))})}function dn(e){return J(this,null,function*(){let t=yield e.parser.getDependencies(`node`),n=new Map;return t.forEach((t,r)=>{let i=ln(e,r,t);i!=null&&n.set(r,i)}),n})}var fn={Aa:`aa`,Ih:`ih`,Ou:`ou`,Ee:`ee`,Oh:`oh`,Blink:`blink`,Happy:`happy`,Angry:`angry`,Sad:`sad`,Relaxed:`relaxed`,LookUp:`lookUp`,Surprised:`surprised`,LookDown:`lookDown`,LookLeft:`lookLeft`,LookRight:`lookRight`,BlinkLeft:`blinkLeft`,BlinkRight:`blinkRight`,Neutral:`neutral`};function pn(e){return Math.max(Math.min(e,1),0)}var mn=class e{constructor(){this.blinkExpressionNames=[`blink`,`blinkLeft`,`blinkRight`],this.lookAtExpressionNames=[`lookLeft`,`lookRight`,`lookUp`,`lookDown`],this.mouthExpressionNames=[`aa`,`ee`,`ih`,`oh`,`ou`],this._expressions=[],this._expressionMap={}}get expressions(){return this._expressions.concat()}get expressionMap(){return Object.assign({},this._expressionMap)}get presetExpressionMap(){let e={},t=new Set(Object.values(fn));return Object.entries(this._expressionMap).forEach(([n,r])=>{t.has(n)&&(e[n]=r)}),e}get customExpressionMap(){let e={},t=new Set(Object.values(fn));return Object.entries(this._expressionMap).forEach(([n,r])=>{t.has(n)||(e[n]=r)}),e}copy(e){return this._expressions.concat().forEach(e=>{this.unregisterExpression(e)}),e._expressions.forEach(e=>{this.registerExpression(e)}),this.blinkExpressionNames=e.blinkExpressionNames.concat(),this.lookAtExpressionNames=e.lookAtExpressionNames.concat(),this.mouthExpressionNames=e.mouthExpressionNames.concat(),this}clone(){return new e().copy(this)}getExpression(e){return this._expressionMap[e]??null}registerExpression(e){this._expressions.push(e),this._expressionMap[e.expressionName]=e}unregisterExpression(e){let t=this._expressions.indexOf(e);t===-1&&console.warn(`VRMExpressionManager: The specified expressions is not registered`),this._expressions.splice(t,1),delete this._expressionMap[e.expressionName]}getValue(e){return this.getExpression(e)?.weight??null}setValue(e,t){let n=this.getExpression(e);n&&(n.weight=pn(t))}resetValues(){this._expressions.forEach(e=>{e.weight=0})}getExpressionTrackName(e){let t=this.getExpression(e);return t?`${t.name}.weight`:null}update(){let e=this._calculateWeightMultipliers();this._expressions.forEach(e=>{e.clearAppliedWeight()}),this._expressions.forEach(t=>{let n=1,r=t.expressionName;this.blinkExpressionNames.indexOf(r)!==-1&&(n*=e.blink),this.lookAtExpressionNames.indexOf(r)!==-1&&(n*=e.lookAt),this.mouthExpressionNames.indexOf(r)!==-1&&(n*=e.mouth),t.applyWeight({multiplier:n})})}_calculateWeightMultipliers(){let e=1,t=1,n=1;return this._expressions.forEach(r=>{e-=r.overrideBlinkAmount,t-=r.overrideLookAtAmount,n-=r.overrideMouthAmount}),e=Math.max(0,e),t=Math.max(0,t),n=Math.max(0,n),{blink:e,lookAt:t,mouth:n}}},hn={Color:`color`,EmissionColor:`emissionColor`,ShadeColor:`shadeColor`,MatcapColor:`matcapColor`,RimColor:`rimColor`,OutlineColor:`outlineColor`},gn={_Color:hn.Color,_EmissionColor:hn.EmissionColor,_ShadeColor:hn.ShadeColor,_RimColor:hn.RimColor,_OutlineColor:hn.OutlineColor},_n=new H,er=class e{constructor({material:e,type:t,targetValue:n,targetAlpha:r}){this.material=e,this.type=t,this.targetValue=n,this.targetAlpha=r??1;let i=this._initColorBindState(),a=this._initAlphaBindState();this._state={color:i,alpha:a}}applyWeight(e){let{color:t,alpha:n}=this._state;if(t!=null){let{propertyName:n,deltaValue:r}=t;this.material[n]?.add(_n.copy(r).multiplyScalar(e))}if(n!=null){let{propertyName:t,deltaValue:r}=n;this.material[t]!=null&&(this.material[t]+=r*e)}}clearAppliedWeight(){let{color:e,alpha:t}=this._state;if(e!=null){let{propertyName:t,initialValue:n}=e;this.material[t]?.copy(n)}if(t!=null){let{propertyName:e,initialValue:n}=t;this.material[e]!=null&&(this.material[e]=n)}}_initColorBindState(){let{material:e,type:t,targetValue:n}=this,r=this._getPropertyNameMap()?.[t]?.[0]??null;if(r==null)return console.warn(`Tried to add a material color bind to the material ${e.name??`(no name)`}, the type ${t} but the material or the type is not supported.`),null;let i=e[r].clone();return{propertyName:r,initialValue:i,deltaValue:new H(n.r-i.r,n.g-i.g,n.b-i.b)}}_initAlphaBindState(){let{material:e,type:t,targetAlpha:n}=this,r=this._getPropertyNameMap()?.[t]?.[1]??null;if(r==null&&n!==1)return console.warn(`Tried to add a material alpha bind to the material ${e.name??`(no name)`}, the type ${t} but the material or the type does not support alpha.`),null;if(r==null)return null;let i=e[r];return{propertyName:r,initialValue:i,deltaValue:n-i}}_getPropertyNameMap(){return Object.entries(e._propertyNameMapMap).find(([e])=>this.material[e]===!0)?.[1]??null}};er._propertyNameMapMap={isMeshStandardMaterial:{color:[`color`,`opacity`],emissionColor:[`emissive`,null]},isMeshBasicMaterial:{color:[`color`,`opacity`]},isMToonMaterial:{color:[`color`,`opacity`],emissionColor:[`emissive`,null],outlineColor:[`outlineColorFactor`,null],matcapColor:[`matcapFactor`,null],rimColor:[`parametricRimColorFactor`,null],shadeColor:[`shadeColorFactor`,null]}};var tr=er,nr=class{constructor({primitives:e,index:t,weight:n}){this.primitives=e,this.index=t,this.weight=n}applyWeight(e){this.primitives.forEach(t=>{t.morphTargetInfluences?.[this.index]!=null&&(t.morphTargetInfluences[this.index]+=this.weight*e)})}clearAppliedWeight(){this.primitives.forEach(e=>{e.morphTargetInfluences?.[this.index]!=null&&(e.morphTargetInfluences[this.index]=0)})}},rr=new i,ir=class e{constructor({material:t,scale:n,offset:r}){this.material=t,this.scale=n,this.offset=r;let i=Object.entries(e._propertyNamesMap).find(([e])=>t[e]===!0)?.[1];i==null?(console.warn(`Tried to add a texture transform bind to the material ${t.name??`(no name)`} but the material is not supported.`),this._properties=[]):(this._properties=[],i.forEach(e=>{let i=t[e]?.clone();if(!i)return null;t[e]=i;let a=i.offset.clone(),o=i.repeat.clone(),s=r.clone().sub(a),c=n.clone().sub(o);this._properties.push({name:e,initialOffset:a,deltaOffset:s,initialScale:o,deltaScale:c})}))}applyWeight(e){this._properties.forEach(t=>{let n=this.material[t.name];n!==void 0&&(n.offset.add(rr.copy(t.deltaOffset).multiplyScalar(e)),n.repeat.add(rr.copy(t.deltaScale).multiplyScalar(e)))})}clearAppliedWeight(){this._properties.forEach(e=>{let t=this.material[e.name];t!==void 0&&(t.offset.copy(e.initialOffset),t.repeat.copy(e.initialScale))})}};ir._propertyNamesMap={isMeshStandardMaterial:[`map`,`emissiveMap`,`bumpMap`,`normalMap`,`displacementMap`,`roughnessMap`,`metalnessMap`,`alphaMap`],isMeshBasicMaterial:[`map`,`specularMap`,`alphaMap`],isMToonMaterial:[`map`,`normalMap`,`emissiveMap`,`shadeMultiplyTexture`,`rimMultiplyTexture`,`outlineWidthMultiplyTexture`,`uvAnimationMaskTexture`]};var ar=ir,or=new Set([`1.0`,`1.0-beta`]),sr=class e{get name(){return`VRMExpressionLoaderPlugin`}constructor(e){this.parser=e}afterRoot(e){return J(this,null,function*(){e.userData.vrmExpressionManager=yield this._import(e)})}_import(e){return J(this,null,function*(){return(yield this._v1Import(e))||(yield this._v0Import(e))||null})}_v1Import(e){return J(this,null,function*(){let t=this.parser.json;if(t.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let n=t.extensions?.VRMC_vrm;if(!n)return null;let r=n.specVersion;if(!or.has(r))return console.warn(`VRMExpressionLoaderPlugin: Unknown VRMC_vrm specVersion "${r}"`),null;let a=n.expressions;if(!a)return null;let o=new Set(Object.values(fn)),s=new Map;a.preset!=null&&Object.entries(a.preset).forEach(([e,t])=>{if(t!=null){if(!o.has(e)){console.warn(`VRMExpressionLoaderPlugin: Unknown preset name "${e}" detected. Ignoring the expression`);return}s.set(e,t)}}),a.custom!=null&&Object.entries(a.custom).forEach(([e,t])=>{o.has(e)?console.warn(`VRMExpressionLoaderPlugin: Custom expression cannot have preset name "${e}". Ignoring the expression`):s.set(e,t)});let c=new mn;return yield Promise.all(Array.from(s.entries()).map(t=>J(this,[t],function*([t,n]){var r,a,o;let s=new cn(t);if(e.scene.add(s),s.isBinary=n.isBinary??!1,s.overrideBlink=n.overrideBlink??`none`,s.overrideLookAt=n.overrideLookAt??`none`,s.overrideMouth=n.overrideMouth??`none`,(r=n.morphTargetBinds)==null||r.forEach(t=>J(this,null,function*(){if(t.node===void 0||t.index===void 0)return;let r=yield un(e,t.node),i=t.index;r.every(e=>Array.isArray(e.morphTargetInfluences)&&i<e.morphTargetInfluences.length)?s.addBind(new nr({primitives:r,index:i,weight:t.weight??1})):console.warn(`VRMExpressionLoaderPlugin: ${n.name} attempts to index morph #${i} but not found.`)})),n.materialColorBinds||n.textureTransformBinds){let t=[];e.scene.traverse(e=>{let n=e.material;n&&(Array.isArray(n)?t.push(...n):t.push(n))}),(a=n.materialColorBinds)==null||a.forEach(e=>J(this,null,function*(){t.filter(t=>{let n=this.parser.associations.get(t)?.materials;return e.material===n}).forEach(t=>{s.addBind(new tr({material:t,type:e.type,targetValue:new H().fromArray(e.targetValue),targetAlpha:e.targetValue[3]}))})})),(o=n.textureTransformBinds)==null||o.forEach(e=>J(this,null,function*(){t.filter(t=>{let n=this.parser.associations.get(t)?.materials;return e.material===n}).forEach(t=>{s.addBind(new ar({material:t,offset:new i().fromArray(e.offset??[0,0]),scale:new i().fromArray(e.scale??[1,1])}))})}))}c.registerExpression(s)}))),c})}_v0Import(t){return J(this,null,function*(){let n=this.parser.json,r=n.extensions?.VRM;if(!r)return null;let a=r.blendShapeMaster;if(!a)return null;let o=new mn,s=a.blendShapeGroups;if(!s)return o;let c=new Set;return yield Promise.all(s.map(r=>J(this,null,function*(){let a=r.presetName,s=(a!=null&&e.v0v1PresetNameMap[a]||null)??r.name;if(s==null){console.warn(`VRMExpressionLoaderPlugin: One of custom expressions has no name. Ignoring the expression`);return}if(c.has(s)){console.warn(`VRMExpressionLoaderPlugin: An expression preset ${a} has duplicated entries. Ignoring the expression`);return}c.add(s);let l=new cn(s);t.scene.add(l),l.isBinary=r.isBinary??!1,r.binds&&r.binds.forEach(e=>J(this,null,function*(){var i;if(e.mesh===void 0||e.index===void 0)return;let a=[];if((i=n.nodes)==null||i.forEach((t,n)=>{t.mesh===e.mesh&&a.push(n)}),a.length===0){console.warn(`VRMExpressionLoaderPlugin: ${r.name} attempts to bind a morph target to the mesh #${e.mesh} but the mesh is not found or not used in the scene. Ignoring the bind.`);return}let o=e.index;yield Promise.all(a.map(n=>J(this,null,function*(){let i=yield un(t,n);i.every(e=>Array.isArray(e.morphTargetInfluences)&&o<e.morphTargetInfluences.length)?l.addBind(new nr({primitives:i,index:o,weight:.01*(e.weight??100)})):console.warn(`VRMExpressionLoaderPlugin: ${r.name} attempts to index ${o}th morph but not found.`)})))}));let u=r.materialValues;u&&u.length!==0&&u.forEach(e=>{if(e.materialName===void 0||e.propertyName===void 0||e.targetValue===void 0)return;let n=[];t.scene.traverse(t=>{if(t.material){let r=t.material;Array.isArray(r)?n.push(...r.filter(t=>(t.name===e.materialName||t.name===e.materialName+` (Outline)`)&&n.indexOf(t)===-1)):r.name===e.materialName&&n.indexOf(r)===-1&&n.push(r)}});let r=e.propertyName;n.forEach(t=>{if(r===`_MainTex_ST`){let n=new i(e.targetValue[0],e.targetValue[1]),r=new i(e.targetValue[2],e.targetValue[3]);r.y=1-r.y-n.y,l.addBind(new ar({material:t,scale:n,offset:r}));return}let n=gn[r];n?l.addBind(new tr({material:t,type:n,targetValue:new H().fromArray(e.targetValue),targetAlpha:e.targetValue[3]})):console.warn(r+` is not supported`)})}),o.registerExpression(l)}))),o})}};sr.v0v1PresetNameMap={a:`aa`,e:`ee`,i:`ih`,o:`oh`,u:`ou`,blink:`blink`,joy:`happy`,angry:`angry`,sorrow:`sad`,fun:`relaxed`,lookup:`lookUp`,lookdown:`lookDown`,lookleft:`lookLeft`,lookright:`lookRight`,blink_l:`blinkLeft`,blink_r:`blinkRight`,neutral:`neutral`};var cr=sr,lr=class e{constructor(t,n){this._firstPersonOnlyLayer=e.DEFAULT_FIRSTPERSON_ONLY_LAYER,this._thirdPersonOnlyLayer=e.DEFAULT_THIRDPERSON_ONLY_LAYER,this._initializedLayers=!1,this.humanoid=t,this.meshAnnotations=n}copy(e){if(this.humanoid!==e.humanoid)throw Error(`VRMFirstPerson: humanoid must be same in order to copy`);return this.meshAnnotations=e.meshAnnotations.map(e=>({meshes:e.meshes.concat(),type:e.type})),this}clone(){return new e(this.humanoid,this.meshAnnotations).copy(this)}get firstPersonOnlyLayer(){return this._firstPersonOnlyLayer}get thirdPersonOnlyLayer(){return this._thirdPersonOnlyLayer}setup({firstPersonOnlyLayer:t=e.DEFAULT_FIRSTPERSON_ONLY_LAYER,thirdPersonOnlyLayer:n=e.DEFAULT_THIRDPERSON_ONLY_LAYER}={}){this._initializedLayers||=(this._firstPersonOnlyLayer=t,this._thirdPersonOnlyLayer=n,this.meshAnnotations.forEach(e=>{e.meshes.forEach(t=>{e.type===`firstPersonOnly`?(t.layers.set(this._firstPersonOnlyLayer),t.traverse(e=>e.layers.set(this._firstPersonOnlyLayer))):e.type===`thirdPersonOnly`?(t.layers.set(this._thirdPersonOnlyLayer),t.traverse(e=>e.layers.set(this._thirdPersonOnlyLayer))):e.type===`auto`&&this._createHeadlessModel(t)})}),!0)}_excludeTriangles(e,t,n,r){let i=0;if(t!=null&&t.length>0)for(let a=0;a<e.length;a+=3){let o=e[a],s=e[a+1],c=e[a+2],l=t[o],u=n[o];if(l[0]>0&&r.includes(u[0])||l[1]>0&&r.includes(u[1])||l[2]>0&&r.includes(u[2])||l[3]>0&&r.includes(u[3]))continue;let d=t[s],f=n[s];if(d[0]>0&&r.includes(f[0])||d[1]>0&&r.includes(f[1])||d[2]>0&&r.includes(f[2])||d[3]>0&&r.includes(f[3]))continue;let p=t[c],m=n[c];p[0]>0&&r.includes(m[0])||p[1]>0&&r.includes(m[1])||p[2]>0&&r.includes(m[2])||p[3]>0&&r.includes(m[3])||(e[i++]=o,e[i++]=s,e[i++]=c)}return i}_createErasedMesh(e,t){let n=new _(e.geometry.clone(),e.material);n.name=`${e.name}(erase)`,n.frustumCulled=e.frustumCulled,n.layers.set(this._firstPersonOnlyLayer);let r=n.geometry,i=r.getAttribute(`skinIndex`),a=i instanceof F?[]:i.array,o=[];for(let e=0;e<a.length;e+=4)o.push([a[e],a[e+1],a[e+2],a[e+3]]);let s=r.getAttribute(`skinWeight`),c=s instanceof F?[]:s.array,l=[];for(let e=0;e<c.length;e+=4)l.push([c[e],c[e+1],c[e+2],c[e+3]]);let u=r.getIndex();if(!u)throw Error(`The geometry doesn't have an index buffer`);let d=Array.from(u.array),p=this._excludeTriangles(d,l,o,t),m=[];for(let e=0;e<p;e++)m[e]=d[e];return r.setIndex(m),e.onBeforeRender&&(n.onBeforeRender=e.onBeforeRender),n.bind(new f(e.skeleton.bones,e.skeleton.boneInverses),new k),n}_createHeadlessModelForSkinnedMesh(e,t){let n=[];if(t.skeleton.bones.forEach((e,t)=>{this._isEraseTarget(e)&&n.push(t)}),!n.length){t.layers.enable(this._thirdPersonOnlyLayer),t.layers.enable(this._firstPersonOnlyLayer);return}t.layers.set(this._thirdPersonOnlyLayer);let r=this._createErasedMesh(t,n);e.add(r)}_createHeadlessModel(e){if(e.type===`Group`){if(e.layers.set(this._thirdPersonOnlyLayer),this._isEraseTarget(e))e.traverse(e=>e.layers.set(this._thirdPersonOnlyLayer));else{let t=new B;t.name=`_headless_${e.name}`,t.layers.set(this._firstPersonOnlyLayer),e.parent.add(t),e.children.filter(e=>e.type===`SkinnedMesh`).forEach(e=>{let n=e;this._createHeadlessModelForSkinnedMesh(t,n)})}}else if(e.type===`SkinnedMesh`){let t=e;this._createHeadlessModelForSkinnedMesh(e.parent,t)}else this._isEraseTarget(e)&&(e.layers.set(this._thirdPersonOnlyLayer),e.traverse(e=>e.layers.set(this._thirdPersonOnlyLayer)))}_isEraseTarget(e){return e===this.humanoid.getRawBoneNode(`head`)?!0:e.parent?this._isEraseTarget(e.parent):!1}};lr.DEFAULT_FIRSTPERSON_ONLY_LAYER=9,lr.DEFAULT_THIRDPERSON_ONLY_LAYER=10;var ur=lr,dr=new Set([`1.0`,`1.0-beta`]),fr=class{get name(){return`VRMFirstPersonLoaderPlugin`}constructor(e){this.parser=e}afterRoot(e){return J(this,null,function*(){let t=e.userData.vrmHumanoid;if(t!==null){if(t===void 0)throw Error(`VRMFirstPersonLoaderPlugin: vrmHumanoid is undefined. VRMHumanoidLoaderPlugin have to be used first`);e.userData.vrmFirstPerson=yield this._import(e,t)}})}_import(e,t){return J(this,null,function*(){return t==null?null:(yield this._v1Import(e,t))||(yield this._v0Import(e,t))||null})}_v1Import(e,t){return J(this,null,function*(){let n=this.parser.json;if(n.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let r=n.extensions?.VRMC_vrm;if(!r)return null;let i=r.specVersion;if(!dr.has(i))return console.warn(`VRMFirstPersonLoaderPlugin: Unknown VRMC_vrm specVersion "${i}"`),null;let a=r.firstPerson,o=[],s=yield dn(e);return Array.from(s.entries()).forEach(([e,t])=>{let n=(a?.meshAnnotations)?.find(t=>t.node===e);o.push({meshes:t,type:n?.type??`auto`})}),new ur(t,o)})}_v0Import(e,t){return J(this,null,function*(){let n=this.parser.json,r=n.extensions?.VRM;if(!r)return null;let i=r.firstPerson;if(!i)return null;let a=[],o=yield dn(e);return Array.from(o.entries()).forEach(([e,t])=>{let r=n.nodes[e],o=i.meshAnnotations?i.meshAnnotations.find(e=>e.mesh===r.mesh):void 0;a.push({meshes:t,type:this._convertV0FlagToV1Type(o?.firstPersonFlag)})}),new ur(t,a)})}_convertV0FlagToV1Type(e){return e===`FirstPersonOnly`?`firstPersonOnly`:e===`ThirdPersonOnly`?`thirdPersonOnly`:e===`Both`?`both`:`auto`}},pr=new j,mr=new j,hr=new z,gr=class extends B{constructor(e){super(),this.vrmHumanoid=e,this._boneAxesMap=new Map,Object.values(e.humanBones).forEach(e=>{let t=new re(1);t.matrixAutoUpdate=!1,t.material.depthTest=!1,t.material.depthWrite=!1,this.add(t),this._boneAxesMap.set(e,t)})}dispose(){Array.from(this._boneAxesMap.values()).forEach(e=>{e.geometry.dispose(),e.material.dispose()})}updateMatrixWorld(e){Array.from(this._boneAxesMap.entries()).forEach(([e,t])=>{e.node.updateWorldMatrix(!0,!1),e.node.matrixWorld.decompose(pr,hr,mr);let n=pr.set(.1,.1,.1).divide(mr);t.matrix.copy(e.node.matrixWorld).scale(n)}),super.updateMatrixWorld(e)}},_r=`hips.spine.chest.upperChest.neck.head.leftEye.rightEye.jaw.leftUpperLeg.leftLowerLeg.leftFoot.leftToes.rightUpperLeg.rightLowerLeg.rightFoot.rightToes.leftShoulder.leftUpperArm.leftLowerArm.leftHand.rightShoulder.rightUpperArm.rightLowerArm.rightHand.leftThumbMetacarpal.leftThumbProximal.leftThumbDistal.leftIndexProximal.leftIndexIntermediate.leftIndexDistal.leftMiddleProximal.leftMiddleIntermediate.leftMiddleDistal.leftRingProximal.leftRingIntermediate.leftRingDistal.leftLittleProximal.leftLittleIntermediate.leftLittleDistal.rightThumbMetacarpal.rightThumbProximal.rightThumbDistal.rightIndexProximal.rightIndexIntermediate.rightIndexDistal.rightMiddleProximal.rightMiddleIntermediate.rightMiddleDistal.rightRingProximal.rightRingIntermediate.rightRingDistal.rightLittleProximal.rightLittleIntermediate.rightLittleDistal`.split(`.`),ei={hips:null,spine:`hips`,chest:`spine`,upperChest:`chest`,neck:`upperChest`,head:`neck`,leftEye:`head`,rightEye:`head`,jaw:`head`,leftUpperLeg:`hips`,leftLowerLeg:`leftUpperLeg`,leftFoot:`leftLowerLeg`,leftToes:`leftFoot`,rightUpperLeg:`hips`,rightLowerLeg:`rightUpperLeg`,rightFoot:`rightLowerLeg`,rightToes:`rightFoot`,leftShoulder:`upperChest`,leftUpperArm:`leftShoulder`,leftLowerArm:`leftUpperArm`,leftHand:`leftLowerArm`,rightShoulder:`upperChest`,rightUpperArm:`rightShoulder`,rightLowerArm:`rightUpperArm`,rightHand:`rightLowerArm`,leftThumbMetacarpal:`leftHand`,leftThumbProximal:`leftThumbMetacarpal`,leftThumbDistal:`leftThumbProximal`,leftIndexProximal:`leftHand`,leftIndexIntermediate:`leftIndexProximal`,leftIndexDistal:`leftIndexIntermediate`,leftMiddleProximal:`leftHand`,leftMiddleIntermediate:`leftMiddleProximal`,leftMiddleDistal:`leftMiddleIntermediate`,leftRingProximal:`leftHand`,leftRingIntermediate:`leftRingProximal`,leftRingDistal:`leftRingIntermediate`,leftLittleProximal:`leftHand`,leftLittleIntermediate:`leftLittleProximal`,leftLittleDistal:`leftLittleIntermediate`,rightThumbMetacarpal:`rightHand`,rightThumbProximal:`rightThumbMetacarpal`,rightThumbDistal:`rightThumbProximal`,rightIndexProximal:`rightHand`,rightIndexIntermediate:`rightIndexProximal`,rightIndexDistal:`rightIndexIntermediate`,rightMiddleProximal:`rightHand`,rightMiddleIntermediate:`rightMiddleProximal`,rightMiddleDistal:`rightMiddleIntermediate`,rightRingProximal:`rightHand`,rightRingIntermediate:`rightRingProximal`,rightRingDistal:`rightRingIntermediate`,rightLittleProximal:`rightHand`,rightLittleIntermediate:`rightLittleProximal`,rightLittleDistal:`rightLittleIntermediate`};function ti(e){return e.invert?e.invert():e.inverse(),e}var ni=new j,ri=new z,ii=class{constructor(e){this.humanBones=e,this.restPose=this.getAbsolutePose()}getAbsolutePose(){let e={};return Object.keys(this.humanBones).forEach(t=>{let n=t,r=this.getBoneNode(n);r&&(ni.copy(r.position),ri.copy(r.quaternion),e[n]={position:ni.toArray(),rotation:ri.toArray()})}),e}getPose(){let e={};return Object.keys(this.humanBones).forEach(t=>{let n=t,r=this.getBoneNode(n);if(!r)return;ni.set(0,0,0),ri.identity();let i=this.restPose[n];i!=null&&i.position&&ni.fromArray(i.position).negate(),i!=null&&i.rotation&&ti(ri.fromArray(i.rotation)),ni.add(r.position),ri.premultiply(r.quaternion),e[n]={position:ni.toArray(),rotation:ri.toArray()}}),e}setPose(e){Object.entries(e).forEach(([e,t])=>{let n=e,r=this.getBoneNode(n);if(!r)return;let i=this.restPose[n];i&&(t!=null&&t.position&&(r.position.fromArray(t.position),i.position&&r.position.add(ni.fromArray(i.position))),t!=null&&t.rotation&&(r.quaternion.fromArray(t.rotation),i.rotation&&r.quaternion.multiply(ri.fromArray(i.rotation))))})}resetPose(){Object.entries(this.restPose).forEach(([e,t])=>{let n=this.getBoneNode(e);n&&(t!=null&&t.position&&n.position.fromArray(t.position),t!=null&&t.rotation&&n.quaternion.fromArray(t.rotation))})}getBone(e){return this.humanBones[e]??void 0}getBoneNode(e){return this.humanBones[e]?.node??null}},ai=new j,oi=new z,si=new j,ci=class e extends ii{static _setupTransforms(e){let t=new u;t.name=`VRMHumanoidRig`;let n={},r={},i={},a={};_r.forEach(t=>{var o;let s=e.getBoneNode(t);if(s){let e=new j,c=new z;s.updateWorldMatrix(!0,!1),s.matrixWorld.decompose(e,c,ai),n[t]=e,r[t]=c,i[t]=s.quaternion.clone();let l=new z;(o=s.parent)==null||o.matrixWorld.decompose(ai,l,ai),a[t]=l}});let o={};return _r.forEach(r=>{let i=e.getBoneNode(r);if(i){let e=n[r],a=r,s;for(;s==null&&(a=ei[a])!=null;)s=n[a];let c=new u;c.name=`Normalized_`+i.name,(a?o[a]?.node:t).add(c),c.position.copy(e),s&&c.position.sub(s),o[r]={node:c}}}),{rigBones:o,root:t,parentWorldRotations:a,boneRotations:i}}constructor(t){let{rigBones:n,root:r,parentWorldRotations:i,boneRotations:a}=e._setupTransforms(t);super(n),this.original=t,this.root=r,this._parentWorldRotations=i,this._boneRotations=a}update(){_r.forEach(e=>{let t=this.original.getBoneNode(e);if(t!=null){let n=this.getBoneNode(e),r=this._parentWorldRotations[e],i=oi.copy(r).invert(),a=this._boneRotations[e];if(t.quaternion.copy(n.quaternion).multiply(r).premultiply(i).multiply(a),e===`hips`){let e=n.getWorldPosition(si);t.parent.updateWorldMatrix(!0,!1);let r=t.parent.matrixWorld,i=e.applyMatrix4(r.invert());t.position.copy(i)}}})}},li=class e{get restPose(){return console.warn(`VRMHumanoid: restPose is deprecated. Use either rawRestPose or normalizedRestPose instead.`),this.rawRestPose}get rawRestPose(){return this._rawHumanBones.restPose}get normalizedRestPose(){return this._normalizedHumanBones.restPose}get humanBones(){return this._rawHumanBones.humanBones}get rawHumanBones(){return this._rawHumanBones.humanBones}get normalizedHumanBones(){return this._normalizedHumanBones.humanBones}get normalizedHumanBonesRoot(){return this._normalizedHumanBones.root}constructor(e,t){this.autoUpdateHumanBones=t?.autoUpdateHumanBones??!0,this._rawHumanBones=new ii(e),this._normalizedHumanBones=new ci(this._rawHumanBones)}copy(e){return this.autoUpdateHumanBones=e.autoUpdateHumanBones,this._rawHumanBones=new ii(e.humanBones),this._normalizedHumanBones=new ci(this._rawHumanBones),this}clone(){return new e(this.humanBones,{autoUpdateHumanBones:this.autoUpdateHumanBones}).copy(this)}getAbsolutePose(){return console.warn(`VRMHumanoid: getAbsolutePose() is deprecated. Use either getRawAbsolutePose() or getNormalizedAbsolutePose() instead.`),this.getRawAbsolutePose()}getRawAbsolutePose(){return this._rawHumanBones.getAbsolutePose()}getNormalizedAbsolutePose(){return this._normalizedHumanBones.getAbsolutePose()}getPose(){return console.warn(`VRMHumanoid: getPose() is deprecated. Use either getRawPose() or getNormalizedPose() instead.`),this.getRawPose()}getRawPose(){return this._rawHumanBones.getPose()}getNormalizedPose(){return this._normalizedHumanBones.getPose()}setPose(e){return console.warn(`VRMHumanoid: setPose() is deprecated. Use either setRawPose() or setNormalizedPose() instead.`),this.setRawPose(e)}setRawPose(e){return this._rawHumanBones.setPose(e)}setNormalizedPose(e){return this._normalizedHumanBones.setPose(e)}resetPose(){return console.warn(`VRMHumanoid: resetPose() is deprecated. Use either resetRawPose() or resetNormalizedPose() instead.`),this.resetRawPose()}resetRawPose(){return this._rawHumanBones.resetPose()}resetNormalizedPose(){return this._normalizedHumanBones.resetPose()}getBone(e){return console.warn(`VRMHumanoid: getBone() is deprecated. Use either getRawBone() or getNormalizedBone() instead.`),this.getRawBone(e)}getRawBone(e){return this._rawHumanBones.getBone(e)}getNormalizedBone(e){return this._normalizedHumanBones.getBone(e)}getBoneNode(e){return console.warn(`VRMHumanoid: getBoneNode() is deprecated. Use either getRawBoneNode() or getNormalizedBoneNode() instead.`),this.getRawBoneNode(e)}getRawBoneNode(e){return this._rawHumanBones.getBoneNode(e)}getNormalizedBoneNode(e){return this._normalizedHumanBones.getBoneNode(e)}update(){this.autoUpdateHumanBones&&this._normalizedHumanBones.update()}},ui={Hips:`hips`,Spine:`spine`,Head:`head`,LeftUpperLeg:`leftUpperLeg`,LeftLowerLeg:`leftLowerLeg`,LeftFoot:`leftFoot`,RightUpperLeg:`rightUpperLeg`,RightLowerLeg:`rightLowerLeg`,RightFoot:`rightFoot`,LeftUpperArm:`leftUpperArm`,LeftLowerArm:`leftLowerArm`,LeftHand:`leftHand`,RightUpperArm:`rightUpperArm`,RightLowerArm:`rightLowerArm`,RightHand:`rightHand`},di=new Set([`1.0`,`1.0-beta`]),fi={leftThumbProximal:`leftThumbMetacarpal`,leftThumbIntermediate:`leftThumbProximal`,rightThumbProximal:`rightThumbMetacarpal`,rightThumbIntermediate:`rightThumbProximal`},pi=class{get name(){return`VRMHumanoidLoaderPlugin`}constructor(e,t){this.parser=e,this.helperRoot=t?.helperRoot,this.autoUpdateHumanBones=t?.autoUpdateHumanBones}afterRoot(e){return J(this,null,function*(){e.userData.vrmHumanoid=yield this._import(e)})}_import(e){return J(this,null,function*(){return(yield this._v1Import(e))||(yield this._v0Import(e))||null})}_v1Import(e){return J(this,null,function*(){let t=this.parser.json;if(t.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let n=t.extensions?.VRMC_vrm;if(!n)return null;let r=n.specVersion;if(!di.has(r))return console.warn(`VRMHumanoidLoaderPlugin: Unknown VRMC_vrm specVersion "${r}"`),null;let i=n.humanoid;if(!i)return null;let a=i.humanBones.leftThumbIntermediate!=null||i.humanBones.rightThumbIntermediate!=null,o={};i.humanBones!=null&&(yield Promise.all(Object.entries(i.humanBones).map(e=>J(this,[e],function*([e,t]){let n=e,r=t.node;if(a){let e=fi[n];e!=null&&(n=e)}let i=yield this.parser.getDependency(`node`,r);i==null?console.warn(`A glTF node bound to the humanoid bone ${n} (index = ${r}) does not exist`):o[n]={node:i}}))));let s=new li(this._ensureRequiredBonesExist(o),{autoUpdateHumanBones:this.autoUpdateHumanBones});if(e.scene.add(s.normalizedHumanBonesRoot),this.helperRoot){let e=new gr(s);this.helperRoot.add(e),e.renderOrder=this.helperRoot.renderOrder}return s})}_v0Import(e){return J(this,null,function*(){let t=this.parser.json.extensions?.VRM;if(!t)return null;let n=t.humanoid;if(!n)return null;let r={};n.humanBones!=null&&(yield Promise.all(n.humanBones.map(e=>J(this,null,function*(){let t=e.bone,n=e.node;if(t==null||n==null)return;if(n<0){console.warn(`A glTF node index for the humanoid bone ${t} is negative (${n}), ignoring this bone.`);return}let i=yield this.parser.getDependency(`node`,n);if(i==null){console.warn(`A glTF node bound to the humanoid bone ${t} (index = ${n}) does not exist`);return}let a=fi[t]??t;r[a]==null?r[a]={node:i}:console.warn(`Multiple bone entries for ${a} detected (index = ${n}), ignoring duplicated entries.`)}))));let i=new li(this._ensureRequiredBonesExist(r),{autoUpdateHumanBones:this.autoUpdateHumanBones});if(e.scene.add(i.normalizedHumanBonesRoot),this.helperRoot){let e=new gr(i);this.helperRoot.add(e),e.renderOrder=this.helperRoot.renderOrder}return i})}_ensureRequiredBonesExist(e){let t=Object.values(ui).filter(t=>e[t]==null);if(t.length>0)throw Error(`VRMHumanoidLoaderPlugin: These humanoid bones are required but not exist: ${t.join(`, `)}`);return e}},mi=class extends e{constructor(){super(),this._currentTheta=0,this._currentRadius=0,this.theta=0,this.radius=0,this._currentTheta=0,this._currentRadius=0,this._attrPos=new D(new Float32Array(195),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(189),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1;this._currentTheta!==this.theta&&(this._currentTheta=this.theta,e=!0),this._currentRadius!==this.radius&&(this._currentRadius=this.radius,e=!0),e&&this._buildPosition()}_buildPosition(){this._attrPos.setXYZ(0,0,0,0);for(let e=0;e<64;e++){let t=e/63*this._currentTheta;this._attrPos.setXYZ(e+1,this._currentRadius*Math.sin(t),0,this._currentRadius*Math.cos(t))}this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<63;e++)this._attrIndex.setXYZ(e*3,0,e+1,e+2);this._attrIndex.needsUpdate=!0}},hi=class extends e{constructor(){super(),this.radius=0,this._currentRadius=0,this.tail=new j,this._currentTail=new j,this._attrPos=new D(new Float32Array(294),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(194),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1;this._currentRadius!==this.radius&&(this._currentRadius=this.radius,e=!0),this._currentTail.equals(this.tail)||(this._currentTail.copy(this.tail),e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<32;e++){let t=e/16*Math.PI;this._attrPos.setXYZ(e,Math.cos(t),Math.sin(t),0),this._attrPos.setXYZ(32+e,0,Math.cos(t),Math.sin(t)),this._attrPos.setXYZ(64+e,Math.sin(t),0,Math.cos(t))}this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.setXYZ(96,0,0,0),this._attrPos.setXYZ(97,this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(64+e*2,32+e,32+t),this._attrIndex.setXY(128+e*2,64+e,64+t)}this._attrIndex.setXY(192,96,97),this._attrIndex.needsUpdate=!0}},gi=new z,_i=new z,ea=new j,ta=new j,na=Math.sqrt(2)/2,ra=new z(0,0,-na,na),ia=new j(0,1,0),aa=class extends B{constructor(e){super(),this.matrixAutoUpdate=!1,this.vrmLookAt=e;{let e=new mi;e.radius=.5;let t=new gt({color:65280,transparent:!0,opacity:.5,side:2,depthTest:!1,depthWrite:!1});this._meshPitch=new o(e,t),this.add(this._meshPitch)}{let e=new mi;e.radius=.5;let t=new gt({color:0xff0000,transparent:!0,opacity:.5,side:2,depthTest:!1,depthWrite:!1});this._meshYaw=new o(e,t),this.add(this._meshYaw)}{let e=new hi;e.radius=.1;let t=new R({color:0xffffff,depthTest:!1,depthWrite:!1});this._lineTarget=new pe(e,t),this._lineTarget.frustumCulled=!1,this.add(this._lineTarget)}}dispose(){this._meshYaw.geometry.dispose(),this._meshYaw.material.dispose(),this._meshPitch.geometry.dispose(),this._meshPitch.material.dispose(),this._lineTarget.geometry.dispose(),this._lineTarget.material.dispose()}updateMatrixWorld(e){let t=P.DEG2RAD*this.vrmLookAt.yaw;this._meshYaw.geometry.theta=t,this._meshYaw.geometry.update();let n=P.DEG2RAD*this.vrmLookAt.pitch;this._meshPitch.geometry.theta=n,this._meshPitch.geometry.update(),this.vrmLookAt.getLookAtWorldPosition(ea),this.vrmLookAt.getLookAtWorldQuaternion(gi),gi.multiply(this.vrmLookAt.getFaceFrontQuaternion(_i)),this._meshYaw.position.copy(ea),this._meshYaw.quaternion.copy(gi),this._meshPitch.position.copy(ea),this._meshPitch.quaternion.copy(gi),this._meshPitch.quaternion.multiply(_i.setFromAxisAngle(ia,t)),this._meshPitch.quaternion.multiply(ra);let{target:r,autoUpdate:i}=this.vrmLookAt;r!=null&&i&&(r.getWorldPosition(ta).sub(ea),this._lineTarget.geometry.tail.copy(ta),this._lineTarget.geometry.update(),this._lineTarget.position.copy(ea)),super.updateMatrixWorld(e)}},oa=new j,sa=new j;function ca(e,t){return e.matrixWorld.decompose(oa,t,sa),t}function la(e){return[Math.atan2(-e.z,e.x),Math.atan2(e.y,Math.sqrt(e.x*e.x+e.z*e.z))]}function ua(e){let t=Math.round(e/2/Math.PI);return e-2*Math.PI*t}var da=new j(0,0,1),fa=new j,pa=new j,ma=new j,ha=new z,ga=new z,_a=new z,eo=new z,to=new U,no=class e{constructor(e,t){this.offsetFromHeadBone=new j,this.autoUpdate=!0,this.faceFront=new j(0,0,1),this.humanoid=e,this.applier=t,this._yaw=0,this._pitch=0,this._needsUpdate=!0,this._restHeadWorldQuaternion=this.getLookAtWorldQuaternion(new z)}get yaw(){return this._yaw}set yaw(e){this._yaw=e,this._needsUpdate=!0}get pitch(){return this._pitch}set pitch(e){this._pitch=e,this._needsUpdate=!0}get euler(){return console.warn(`VRMLookAt: euler is deprecated. use getEuler() instead.`),this.getEuler(new U)}getEuler(e){return e.set(P.DEG2RAD*this._pitch,P.DEG2RAD*this._yaw,0,`YXZ`)}copy(e){if(this.humanoid!==e.humanoid)throw Error(`VRMLookAt: humanoid must be same in order to copy`);return this.offsetFromHeadBone.copy(e.offsetFromHeadBone),this.applier=e.applier,this.autoUpdate=e.autoUpdate,this.target=e.target,this.faceFront.copy(e.faceFront),this}clone(){return new e(this.humanoid,this.applier).copy(this)}reset(){this._yaw=0,this._pitch=0,this._needsUpdate=!0}getLookAtWorldPosition(e){let t=this.humanoid.getRawBoneNode(`head`);return e.copy(this.offsetFromHeadBone).applyMatrix4(t.matrixWorld)}getLookAtWorldQuaternion(e){return ca(this.humanoid.getRawBoneNode(`head`),e)}getFaceFrontQuaternion(e){if(this.faceFront.distanceToSquared(da)<.01)return e.copy(this._restHeadWorldQuaternion).invert();let[t,n]=la(this.faceFront);return to.set(0,.5*Math.PI+t,n,`YZX`),e.setFromEuler(to).premultiply(eo.copy(this._restHeadWorldQuaternion).invert())}getLookAtWorldDirection(e){return this.getLookAtWorldQuaternion(ga),this.getFaceFrontQuaternion(_a),e.copy(da).applyQuaternion(ga).applyQuaternion(_a).applyEuler(this.getEuler(to))}lookAt(e){let t=ha.copy(this._restHeadWorldQuaternion).multiply(ti(this.getLookAtWorldQuaternion(ga))),n=this.getLookAtWorldPosition(pa),r=ma.copy(e).sub(n).applyQuaternion(t).normalize(),[i,a]=la(this.faceFront),[o,s]=la(r),c=ua(o-i),l=ua(a-s);this._yaw=P.RAD2DEG*c,this._pitch=P.RAD2DEG*l,this._needsUpdate=!0}update(e){this.target!=null&&this.autoUpdate&&this.lookAt(this.target.getWorldPosition(fa)),this._needsUpdate&&(this._needsUpdate=!1,this.applier.applyYawPitch(this._yaw,this._pitch))}};no.EULER_ORDER=`YXZ`;var ro=no,io=new j(0,0,1),ao=new z,oo=new z,so=new U(0,0,0,`YXZ`),co=class{constructor(e,t,n,r,i){this.humanoid=e,this.rangeMapHorizontalInner=t,this.rangeMapHorizontalOuter=n,this.rangeMapVerticalDown=r,this.rangeMapVerticalUp=i,this.faceFront=new j(0,0,1),this._restQuatLeftEye=new z,this._restQuatRightEye=new z,this._restLeftEyeParentWorldQuat=new z,this._restRightEyeParentWorldQuat=new z;let a=this.humanoid.getRawBoneNode(`leftEye`),o=this.humanoid.getRawBoneNode(`rightEye`);a&&(this._restQuatLeftEye.copy(a.quaternion),ca(a.parent,this._restLeftEyeParentWorldQuat)),o&&(this._restQuatRightEye.copy(o.quaternion),ca(o.parent,this._restRightEyeParentWorldQuat))}applyYawPitch(e,t){let n=this.humanoid.getRawBoneNode(`leftEye`),r=this.humanoid.getRawBoneNode(`rightEye`),i=this.humanoid.getNormalizedBoneNode(`leftEye`),a=this.humanoid.getNormalizedBoneNode(`rightEye`);n&&(so.x=t<0?-P.DEG2RAD*this.rangeMapVerticalDown.map(-t):P.DEG2RAD*this.rangeMapVerticalUp.map(t),so.y=e<0?-P.DEG2RAD*this.rangeMapHorizontalInner.map(-e):P.DEG2RAD*this.rangeMapHorizontalOuter.map(e),ao.setFromEuler(so),this._getWorldFaceFrontQuat(oo),i.quaternion.copy(oo).multiply(ao).multiply(oo.invert()),ao.copy(this._restLeftEyeParentWorldQuat),n.quaternion.copy(i.quaternion).multiply(ao).premultiply(ao.invert()).multiply(this._restQuatLeftEye)),r&&(so.x=t<0?-P.DEG2RAD*this.rangeMapVerticalDown.map(-t):P.DEG2RAD*this.rangeMapVerticalUp.map(t),so.y=e<0?-P.DEG2RAD*this.rangeMapHorizontalOuter.map(-e):P.DEG2RAD*this.rangeMapHorizontalInner.map(e),ao.setFromEuler(so),this._getWorldFaceFrontQuat(oo),a.quaternion.copy(oo).multiply(ao).multiply(oo.invert()),ao.copy(this._restRightEyeParentWorldQuat),r.quaternion.copy(a.quaternion).multiply(ao).premultiply(ao.invert()).multiply(this._restQuatRightEye))}lookAt(e){console.warn(`VRMLookAtBoneApplier: lookAt() is deprecated. use apply() instead.`);let t=P.RAD2DEG*e.y,n=P.RAD2DEG*e.x;this.applyYawPitch(t,n)}_getWorldFaceFrontQuat(e){if(this.faceFront.distanceToSquared(io)<.01)return e.identity();let[t,n]=la(this.faceFront);return so.set(0,.5*Math.PI+t,n,`YZX`),e.setFromEuler(so)}};co.type=`bone`;var lo=class{constructor(e,t,n,r,i){this.expressions=e,this.rangeMapHorizontalInner=t,this.rangeMapHorizontalOuter=n,this.rangeMapVerticalDown=r,this.rangeMapVerticalUp=i}applyYawPitch(e,t){t<0?(this.expressions.setValue(`lookDown`,0),this.expressions.setValue(`lookUp`,this.rangeMapVerticalUp.map(-t))):(this.expressions.setValue(`lookUp`,0),this.expressions.setValue(`lookDown`,this.rangeMapVerticalDown.map(t))),e<0?(this.expressions.setValue(`lookLeft`,0),this.expressions.setValue(`lookRight`,this.rangeMapHorizontalOuter.map(-e))):(this.expressions.setValue(`lookRight`,0),this.expressions.setValue(`lookLeft`,this.rangeMapHorizontalOuter.map(e)))}lookAt(e){console.warn(`VRMLookAtBoneApplier: lookAt() is deprecated. use apply() instead.`);let t=P.RAD2DEG*e.y,n=P.RAD2DEG*e.x;this.applyYawPitch(t,n)}};lo.type=`expression`;var uo=class{constructor(e,t){this.inputMaxValue=e,this.outputScale=t}map(e){return this.outputScale*pn(e/this.inputMaxValue)}},fo=new Set([`1.0`,`1.0-beta`]),po=.01,mo=class{get name(){return`VRMLookAtLoaderPlugin`}constructor(e,t){this.parser=e,this.helperRoot=t?.helperRoot}afterRoot(e){return J(this,null,function*(){let t=e.userData.vrmHumanoid;if(t===null)return;if(t===void 0)throw Error(`VRMLookAtLoaderPlugin: vrmHumanoid is undefined. VRMHumanoidLoaderPlugin have to be used first`);let n=e.userData.vrmExpressionManager;if(n!==null){if(n===void 0)throw Error(`VRMLookAtLoaderPlugin: vrmExpressionManager is undefined. VRMExpressionLoaderPlugin have to be used first`);e.userData.vrmLookAt=yield this._import(e,t,n)}})}_import(e,t,n){return J(this,null,function*(){return t==null||n==null?null:(yield this._v1Import(e,t,n))||(yield this._v0Import(e,t,n))||null})}_v1Import(e,t,n){return J(this,null,function*(){let e=this.parser.json;if(e.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let r=e.extensions?.VRMC_vrm;if(!r)return null;let i=r.specVersion;if(!fo.has(i))return console.warn(`VRMLookAtLoaderPlugin: Unknown VRMC_vrm specVersion "${i}"`),null;let a=r.lookAt;if(!a)return null;let o=a.type===`expression`?1:10,s=this._v1ImportRangeMap(a.rangeMapHorizontalInner,o),c=this._v1ImportRangeMap(a.rangeMapHorizontalOuter,o),l=this._v1ImportRangeMap(a.rangeMapVerticalDown,o),u=this._v1ImportRangeMap(a.rangeMapVerticalUp,o),d;d=a.type===`expression`?new lo(n,s,c,l,u):new co(t,s,c,l,u);let f=this._importLookAt(t,d);return f.offsetFromHeadBone.fromArray(a.offsetFromHeadBone??[0,.06,0]),f})}_v1ImportRangeMap(e,t){let n=e?.inputMaxValue??90,r=e?.outputScale??t;return n<po&&(console.warn(`VRMLookAtLoaderPlugin: inputMaxValue of a range map is too small. Consider reviewing the range map!`),n=po),new uo(n,r)}_v0Import(e,t,n){return J(this,null,function*(){let e=this.parser.json.extensions?.VRM;if(!e)return null;let r=e.firstPerson;if(!r)return null;let i=r.lookAtTypeName===`BlendShape`?1:10,a=this._v0ImportDegreeMap(r.lookAtHorizontalInner,i),o=this._v0ImportDegreeMap(r.lookAtHorizontalOuter,i),s=this._v0ImportDegreeMap(r.lookAtVerticalDown,i),c=this._v0ImportDegreeMap(r.lookAtVerticalUp,i),l;l=r.lookAtTypeName===`BlendShape`?new lo(n,a,o,s,c):new co(t,a,o,s,c);let u=this._importLookAt(t,l);return r.firstPersonBoneOffset?u.offsetFromHeadBone.set(r.firstPersonBoneOffset.x??0,r.firstPersonBoneOffset.y??.06,-(r.firstPersonBoneOffset.z??0)):u.offsetFromHeadBone.set(0,.06,0),u.faceFront.set(0,0,-1),l instanceof co&&l.faceFront.set(0,0,-1),u})}_v0ImportDegreeMap(e,t){let n=e?.curve;JSON.stringify(n)!==`[0,0,0,1,1,1,1,0]`&&console.warn(`Curves of LookAtDegreeMap defined in VRM 0.0 are not supported`);let r=e?.xRange??90,i=e?.yRange??t;return r<po&&(console.warn(`VRMLookAtLoaderPlugin: xRange of a degree map is too small. Consider reviewing the degree map!`),r=po),new uo(r,i)}_importLookAt(e,t){let n=new ro(e,t);if(this.helperRoot){let e=new aa(n);this.helperRoot.add(e),e.renderOrder=this.helperRoot.renderOrder}return n}};function ho(e,t){return typeof e!=`string`||e===``?``:(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^/]+).*/i,`$1`)),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}var go=new Set([`1.0`,`1.0-beta`]),_o=class{get name(){return`VRMMetaLoaderPlugin`}constructor(e,t){this.parser=e,this.needThumbnailImage=t?.needThumbnailImage??!1,this.acceptLicenseUrls=t?.acceptLicenseUrls??[`https://vrm.dev/licenses/1.0/`],this.acceptV0Meta=t?.acceptV0Meta??!0}afterRoot(e){return J(this,null,function*(){e.userData.vrmMeta=yield this._import(e)})}_import(e){return J(this,null,function*(){return(yield this._v1Import(e))??(yield this._v0Import(e))??null})}_v1Import(e){return J(this,null,function*(){let e=this.parser.json;if(e.extensionsUsed?.indexOf(`VRMC_vrm`)===-1)return null;let t=e.extensions?.VRMC_vrm;if(t==null)return null;let n=t.specVersion;if(!go.has(n))return console.warn(`VRMMetaLoaderPlugin: Unknown VRMC_vrm specVersion "${n}"`),null;let r=t.meta;if(!r)return null;let i=r.licenseUrl,a;if(!new Set(this.acceptLicenseUrls).has(i))throw Error(`VRMMetaLoaderPlugin: The license url "${i}" is not accepted`);return this.needThumbnailImage&&r.thumbnailImage!=null&&(a=(yield this._extractGLTFImage(r.thumbnailImage))??void 0),{metaVersion:`1`,name:r.name,version:r.version,authors:r.authors,copyrightInformation:r.copyrightInformation,contactInformation:r.contactInformation,references:r.references,thirdPartyLicenses:r.thirdPartyLicenses,thumbnailImage:a,licenseUrl:r.licenseUrl,avatarPermission:r.avatarPermission,allowExcessivelyViolentUsage:r.allowExcessivelyViolentUsage,allowExcessivelySexualUsage:r.allowExcessivelySexualUsage,commercialUsage:r.commercialUsage,allowPoliticalOrReligiousUsage:r.allowPoliticalOrReligiousUsage,allowAntisocialOrHateUsage:r.allowAntisocialOrHateUsage,creditNotation:r.creditNotation,allowRedistribution:r.allowRedistribution,modification:r.modification,otherLicenseUrl:r.otherLicenseUrl}})}_v0Import(e){return J(this,null,function*(){let e=this.parser.json.extensions?.VRM;if(!e)return null;let t=e.meta,n;if(!t)return null;if(!this.acceptV0Meta)throw Error(`VRMMetaLoaderPlugin: Attempted to load VRM0.0 meta but acceptV0Meta is false`);return this.needThumbnailImage&&t.texture!=null&&t.texture!==-1&&(n=yield this.parser.getDependency(`texture`,t.texture)),{metaVersion:`0`,allowedUserName:t.allowedUserName,author:t.author,commercialUssageName:t.commercialUssageName,contactInformation:t.contactInformation,licenseName:t.licenseName,otherLicenseUrl:t.otherLicenseUrl,otherPermissionUrl:t.otherPermissionUrl,reference:t.reference,sexualUssageName:t.sexualUssageName,texture:n??void 0,title:t.title,version:t.version,violentUssageName:t.violentUssageName}})}_extractGLTFImage(e){return J(this,null,function*(){let t=this.parser.json.images?.[e];if(t==null)return console.warn(`VRMMetaLoaderPlugin: Attempt to use images[${e}] of glTF as a thumbnail but the image doesn't exist`),null;let n=t.uri;if(t.bufferView!=null){let e=yield this.parser.getDependency(`bufferView`,t.bufferView),r=new Blob([e],{type:t.mimeType});n=URL.createObjectURL(r)}return n==null?(console.warn(`VRMMetaLoaderPlugin: Attempt to use images[${e}] of glTF as a thumbnail but the image couldn't load properly`),null):yield new le().loadAsync(ho(n,this.parser.options.path)).catch(e=>(console.error(e),console.warn(`VRMMetaLoaderPlugin: Failed to load a thumbnail image`),null))})}},es=class{constructor(e){this.scene=e.scene,this.meta=e.meta,this.humanoid=e.humanoid,this.expressionManager=e.expressionManager,this.firstPerson=e.firstPerson,this.lookAt=e.lookAt}update(e){this.humanoid.update(),this.lookAt&&this.lookAt.update(e),this.expressionManager&&this.expressionManager.update()}},ts=class extends es{constructor(e){super(e),this.materials=e.materials,this.springBoneManager=e.springBoneManager,this.nodeConstraintManager=e.nodeConstraintManager}update(e){super.update(e),this.nodeConstraintManager&&this.nodeConstraintManager.update(),this.springBoneManager&&this.springBoneManager.update(e),this.materials&&this.materials.forEach(t=>{t.update&&t.update(e)})}},ns=Object.defineProperty,rs=Object.getOwnPropertySymbols,is=Object.prototype.hasOwnProperty,as=Object.prototype.propertyIsEnumerable,os=(e,t,n)=>t in e?ns(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n,ss=(e,t)=>{for(var n in t||={})is.call(t,n)&&os(e,n,t[n]);if(rs)for(var n of rs(t))as.call(t,n)&&os(e,n,t[n]);return e},cs=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())});function ls(e,t){e.colorSpace=t}var us=class{get pending(){return Promise.all(this._pendings)}constructor(e,t){this._parser=e,this._materialParams=t,this._pendings=[]}assignPrimitive(e,t){t!=null&&(this._materialParams[e]=t)}assignColor(e,t,n){if(t!=null){let r=new H().fromArray(t);n&&r.convertSRGBToLinear(),this._materialParams[e]=r}}assignTexture(e,t,n){return cs(this,null,function*(){let r=cs(this,null,function*(){if(t!=null){let r=yield this._parser.assignTexture(this._materialParams,e,t);if(r==null){console.warn(`GLTFMToonMaterialParamsAssignHelper: Failed to load texture. The rendering result may be wrong`);return}n&&ls(r,`srgb`)}});return this._pendings.push(r),r})}assignTextureByIndex(e,t,n){return cs(this,null,function*(){return this.assignTexture(e,t==null?void 0:{index:t},n)})}},ds=`// #define PHONG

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

}`,fs=`// #define PHONG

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
`,ps={None:`none`,Normal:`normal`,LitShadeRate:`litShadeRate`,UV:`uv`},ms={None:`none`,WorldCoordinates:`worldCoordinates`,ScreenCoordinates:`screenCoordinates`};function hs(e){return e.colorSpace}var gs=class extends E{constructor(e={}){super({vertexShader:ds,fragmentShader:fs}),this.uvAnimationScrollXSpeedFactor=0,this.uvAnimationScrollYSpeedFactor=0,this.uvAnimationRotationSpeedFactor=0,this.fog=!0,this.normalMapType=0,this._ignoreVertexColor=!0,this._v0CompatShade=!1,this._debugMode=ps.None,this._outlineWidthMode=ms.None,this._isOutline=!1,e.transparentWithZWrite&&(e.depthWrite=!0),delete e.transparentWithZWrite,e.fog=!0,e.lights=!0,e.clipping=!0,this.uniforms=nn.merge([q.common,q.normalmap,q.emissivemap,q.fog,q.lights,{litFactor:{value:new H(1,1,1)},mapUvTransform:{value:new G},colorAlpha:{value:1},normalMapUvTransform:{value:new G},shadeColorFactor:{value:new H(0,0,0)},shadeMultiplyTexture:{value:null},shadeMultiplyTextureUvTransform:{value:new G},shadingShiftFactor:{value:0},shadingShiftTexture:{value:null},shadingShiftTextureUvTransform:{value:new G},shadingShiftTextureScale:{value:1},shadingToonyFactor:{value:.9},giEqualizationFactor:{value:.9},matcapFactor:{value:new H(1,1,1)},matcapTexture:{value:null},matcapTextureUvTransform:{value:new G},parametricRimColorFactor:{value:new H(0,0,0)},rimMultiplyTexture:{value:null},rimMultiplyTextureUvTransform:{value:new G},rimLightingMixFactor:{value:1},parametricRimFresnelPowerFactor:{value:5},parametricRimLiftFactor:{value:0},emissive:{value:new H(0,0,0)},emissiveIntensity:{value:1},emissiveMapUvTransform:{value:new G},outlineWidthMultiplyTexture:{value:null},outlineWidthMultiplyTextureUvTransform:{value:new G},outlineWidthFactor:{value:0},outlineColorFactor:{value:new H(0,0,0)},outlineLightingMixFactor:{value:1},uvAnimationMaskTexture:{value:null},uvAnimationMaskTextureUvTransform:{value:new G},uvAnimationScrollXOffset:{value:0},uvAnimationScrollYOffset:{value:0},uvAnimationRotationPhase:{value:0}},e.uniforms??{}]),this.setValues(e),this._uploadUniformsWorkaround(),this.customProgramCacheKey=()=>[...Object.entries(this._generateDefines()).map(([e,t])=>`${e}:${t}`),this.matcapTexture?`matcapTextureColorSpace:${hs(this.matcapTexture)}`:``,this.shadeMultiplyTexture?`shadeMultiplyTextureColorSpace:${hs(this.shadeMultiplyTexture)}`:``,this.rimMultiplyTexture?`rimMultiplyTextureColorSpace:${hs(this.rimMultiplyTexture)}`:``].join(`,`),this.onBeforeCompile=e=>{let t=Object.entries(ss(ss({},this._generateDefines()),this.defines)).filter(([e,t])=>!!t).map(([e,t])=>`#define ${e} ${t}`).join(`
`)+`
`;e.vertexShader=t+e.vertexShader,e.fragmentShader=t+e.fragmentShader}}get color(){return this.uniforms.litFactor.value}set color(e){this.uniforms.litFactor.value=e}get map(){return this.uniforms.map.value}set map(e){this.uniforms.map.value=e}get normalMap(){return this.uniforms.normalMap.value}set normalMap(e){this.uniforms.normalMap.value=e}get normalScale(){return this.uniforms.normalScale.value}set normalScale(e){this.uniforms.normalScale.value=e}get emissive(){return this.uniforms.emissive.value}set emissive(e){this.uniforms.emissive.value=e}get emissiveIntensity(){return this.uniforms.emissiveIntensity.value}set emissiveIntensity(e){this.uniforms.emissiveIntensity.value=e}get emissiveMap(){return this.uniforms.emissiveMap.value}set emissiveMap(e){this.uniforms.emissiveMap.value=e}get shadeColorFactor(){return this.uniforms.shadeColorFactor.value}set shadeColorFactor(e){this.uniforms.shadeColorFactor.value=e}get shadeMultiplyTexture(){return this.uniforms.shadeMultiplyTexture.value}set shadeMultiplyTexture(e){this.uniforms.shadeMultiplyTexture.value=e}get shadingShiftFactor(){return this.uniforms.shadingShiftFactor.value}set shadingShiftFactor(e){this.uniforms.shadingShiftFactor.value=e}get shadingShiftTexture(){return this.uniforms.shadingShiftTexture.value}set shadingShiftTexture(e){this.uniforms.shadingShiftTexture.value=e}get shadingShiftTextureScale(){return this.uniforms.shadingShiftTextureScale.value}set shadingShiftTextureScale(e){this.uniforms.shadingShiftTextureScale.value=e}get shadingToonyFactor(){return this.uniforms.shadingToonyFactor.value}set shadingToonyFactor(e){this.uniforms.shadingToonyFactor.value=e}get giEqualizationFactor(){return this.uniforms.giEqualizationFactor.value}set giEqualizationFactor(e){this.uniforms.giEqualizationFactor.value=e}get matcapFactor(){return this.uniforms.matcapFactor.value}set matcapFactor(e){this.uniforms.matcapFactor.value=e}get matcapTexture(){return this.uniforms.matcapTexture.value}set matcapTexture(e){this.uniforms.matcapTexture.value=e}get parametricRimColorFactor(){return this.uniforms.parametricRimColorFactor.value}set parametricRimColorFactor(e){this.uniforms.parametricRimColorFactor.value=e}get rimMultiplyTexture(){return this.uniforms.rimMultiplyTexture.value}set rimMultiplyTexture(e){this.uniforms.rimMultiplyTexture.value=e}get rimLightingMixFactor(){return this.uniforms.rimLightingMixFactor.value}set rimLightingMixFactor(e){this.uniforms.rimLightingMixFactor.value=e}get parametricRimFresnelPowerFactor(){return this.uniforms.parametricRimFresnelPowerFactor.value}set parametricRimFresnelPowerFactor(e){this.uniforms.parametricRimFresnelPowerFactor.value=e}get parametricRimLiftFactor(){return this.uniforms.parametricRimLiftFactor.value}set parametricRimLiftFactor(e){this.uniforms.parametricRimLiftFactor.value=e}get outlineWidthMultiplyTexture(){return this.uniforms.outlineWidthMultiplyTexture.value}set outlineWidthMultiplyTexture(e){this.uniforms.outlineWidthMultiplyTexture.value=e}get outlineWidthFactor(){return this.uniforms.outlineWidthFactor.value}set outlineWidthFactor(e){this.uniforms.outlineWidthFactor.value=e}get outlineColorFactor(){return this.uniforms.outlineColorFactor.value}set outlineColorFactor(e){this.uniforms.outlineColorFactor.value=e}get outlineLightingMixFactor(){return this.uniforms.outlineLightingMixFactor.value}set outlineLightingMixFactor(e){this.uniforms.outlineLightingMixFactor.value=e}get uvAnimationMaskTexture(){return this.uniforms.uvAnimationMaskTexture.value}set uvAnimationMaskTexture(e){this.uniforms.uvAnimationMaskTexture.value=e}get uvAnimationScrollXOffset(){return this.uniforms.uvAnimationScrollXOffset.value}set uvAnimationScrollXOffset(e){this.uniforms.uvAnimationScrollXOffset.value=e}get uvAnimationScrollYOffset(){return this.uniforms.uvAnimationScrollYOffset.value}set uvAnimationScrollYOffset(e){this.uniforms.uvAnimationScrollYOffset.value=e}get uvAnimationRotationPhase(){return this.uniforms.uvAnimationRotationPhase.value}set uvAnimationRotationPhase(e){this.uniforms.uvAnimationRotationPhase.value=e}get ignoreVertexColor(){return this._ignoreVertexColor}set ignoreVertexColor(e){this._ignoreVertexColor=e,this.needsUpdate=!0}get v0CompatShade(){return this._v0CompatShade}set v0CompatShade(e){this._v0CompatShade=e,this.needsUpdate=!0}get debugMode(){return this._debugMode}set debugMode(e){this._debugMode=e,this.needsUpdate=!0}get outlineWidthMode(){return this._outlineWidthMode}set outlineWidthMode(e){this._outlineWidthMode=e,this.needsUpdate=!0}get isOutline(){return this._isOutline}set isOutline(e){this._isOutline=e,this.needsUpdate=!0}get isMToonMaterial(){return!0}update(e){this._uploadUniformsWorkaround(),this._updateUVAnimation(e)}copy(e){return super.copy(e),this.map=e.map,this.normalMap=e.normalMap,this.emissiveMap=e.emissiveMap,this.shadeMultiplyTexture=e.shadeMultiplyTexture,this.shadingShiftTexture=e.shadingShiftTexture,this.matcapTexture=e.matcapTexture,this.rimMultiplyTexture=e.rimMultiplyTexture,this.outlineWidthMultiplyTexture=e.outlineWidthMultiplyTexture,this.uvAnimationMaskTexture=e.uvAnimationMaskTexture,this.normalMapType=e.normalMapType,this.uvAnimationScrollXSpeedFactor=e.uvAnimationScrollXSpeedFactor,this.uvAnimationScrollYSpeedFactor=e.uvAnimationScrollYSpeedFactor,this.uvAnimationRotationSpeedFactor=e.uvAnimationRotationSpeedFactor,this.ignoreVertexColor=e.ignoreVertexColor,this.v0CompatShade=e.v0CompatShade,this.debugMode=e.debugMode,this.outlineWidthMode=e.outlineWidthMode,this.isOutline=e.isOutline,this.needsUpdate=!0,this}_updateUVAnimation(e){this.uniforms.uvAnimationScrollXOffset.value+=e*this.uvAnimationScrollXSpeedFactor,this.uniforms.uvAnimationScrollYOffset.value+=e*this.uvAnimationScrollYSpeedFactor,this.uniforms.uvAnimationRotationPhase.value+=e*this.uvAnimationRotationSpeedFactor,this.uniforms.alphaTest.value=this.alphaTest,this.uniformsNeedUpdate=!0}_uploadUniformsWorkaround(){this.uniforms.opacity.value=this.opacity,this._updateTextureMatrix(this.uniforms.map,this.uniforms.mapUvTransform),this._updateTextureMatrix(this.uniforms.normalMap,this.uniforms.normalMapUvTransform),this._updateTextureMatrix(this.uniforms.emissiveMap,this.uniforms.emissiveMapUvTransform),this._updateTextureMatrix(this.uniforms.shadeMultiplyTexture,this.uniforms.shadeMultiplyTextureUvTransform),this._updateTextureMatrix(this.uniforms.shadingShiftTexture,this.uniforms.shadingShiftTextureUvTransform),this._updateTextureMatrix(this.uniforms.matcapTexture,this.uniforms.matcapTextureUvTransform),this._updateTextureMatrix(this.uniforms.rimMultiplyTexture,this.uniforms.rimMultiplyTextureUvTransform),this._updateTextureMatrix(this.uniforms.outlineWidthMultiplyTexture,this.uniforms.outlineWidthMultiplyTextureUvTransform),this._updateTextureMatrix(this.uniforms.uvAnimationMaskTexture,this.uniforms.uvAnimationMaskTextureUvTransform),this.uniformsNeedUpdate=!0}_generateDefines(){let e=this.outlineWidthMultiplyTexture!==null,t=this.map!==null||this.normalMap!==null||this.emissiveMap!==null||this.shadeMultiplyTexture!==null||this.shadingShiftTexture!==null||this.rimMultiplyTexture!==null||this.uvAnimationMaskTexture!==null;return{THREE_VRM_THREE_REVISION:180,OUTLINE:this._isOutline,MTOON_USE_UV:e||t,MTOON_UVS_VERTEX_ONLY:e&&!t,V0_COMPAT_SHADE:this._v0CompatShade,USE_SHADEMULTIPLYTEXTURE:this.shadeMultiplyTexture!==null,USE_SHADINGSHIFTTEXTURE:this.shadingShiftTexture!==null,USE_MATCAPTEXTURE:this.matcapTexture!==null,USE_RIMMULTIPLYTEXTURE:this.rimMultiplyTexture!==null,USE_OUTLINEWIDTHMULTIPLYTEXTURE:this._isOutline&&this.outlineWidthMultiplyTexture!==null,USE_UVANIMATIONMASKTEXTURE:this.uvAnimationMaskTexture!==null,IGNORE_VERTEX_COLOR:this._ignoreVertexColor===!0,DEBUG_NORMAL:this._debugMode===`normal`,DEBUG_LITSHADERATE:this._debugMode===`litShadeRate`,DEBUG_UV:this._debugMode===`uv`,OUTLINE_WIDTH_SCREEN:this._isOutline&&this._outlineWidthMode===ms.ScreenCoordinates}}_updateTextureMatrix(e,t){e.value&&(e.value.matrixAutoUpdate&&e.value.updateMatrix(),t.value.copy(e.value.matrix))}},_s=new Set([`1.0`,`1.0-beta`]),ec=class e{get name(){return e.EXTENSION_NAME}constructor(e,t={}){this.parser=e,this.materialType=t.materialType??gs,this.renderOrderOffset=t.renderOrderOffset??0,this.v0CompatShade=t.v0CompatShade??!1,this.debugMode=t.debugMode??`none`,this._mToonMaterialSet=new Set}beforeRoot(){return cs(this,null,function*(){this._removeUnlitExtensionIfMToonExists()})}afterRoot(e){return cs(this,null,function*(){e.userData.vrmMToonMaterials=Array.from(this._mToonMaterialSet)})}getMaterialType(e){return this._getMToonExtension(e)?this.materialType:null}extendMaterialParams(e,t){let n=this._getMToonExtension(e);return n?this._extendMaterialParams(n,t):null}loadMesh(e){return cs(this,null,function*(){let t=this.parser,n=t.json.meshes?.[e];if(n==null)throw Error(`MToonMaterialLoaderPlugin: Attempt to use meshes[${e}] of glTF but the mesh doesn't exist`);let r=n.primitives,i=yield t.loadMesh(e);if(r.length===1){let e=i,t=r[0].material;t!=null&&this._setupPrimitive(e,t)}else{let e=i;for(let t=0;t<r.length;t++){let n=e.children[t],i=r[t].material;i!=null&&this._setupPrimitive(n,i)}}return i})}_removeUnlitExtensionIfMToonExists(){this.parser.json.materials?.map((e,t)=>{var n;this._getMToonExtension(t)&&(n=e.extensions)!=null&&n.KHR_materials_unlit&&delete e.extensions.KHR_materials_unlit})}_getMToonExtension(t){let n=this.parser.json.materials?.[t];if(n==null){console.warn(`MToonMaterialLoaderPlugin: Attempt to use materials[${t}] of glTF but the material doesn't exist`);return}let r=n.extensions?.[e.EXTENSION_NAME];if(r==null)return;let i=r.specVersion;if(!_s.has(i))console.warn(`MToonMaterialLoaderPlugin: Unknown ${e.EXTENSION_NAME} specVersion "${i}"`);else return r}_extendMaterialParams(e,t){return cs(this,null,function*(){delete t.metalness,delete t.roughness;let n=new us(this.parser,t);n.assignPrimitive(`transparentWithZWrite`,e.transparentWithZWrite),n.assignColor(`shadeColorFactor`,e.shadeColorFactor),n.assignTexture(`shadeMultiplyTexture`,e.shadeMultiplyTexture,!0),n.assignPrimitive(`shadingShiftFactor`,e.shadingShiftFactor),n.assignTexture(`shadingShiftTexture`,e.shadingShiftTexture,!0),n.assignPrimitive(`shadingShiftTextureScale`,e.shadingShiftTexture?.scale),n.assignPrimitive(`shadingToonyFactor`,e.shadingToonyFactor),n.assignPrimitive(`giEqualizationFactor`,e.giEqualizationFactor),n.assignColor(`matcapFactor`,e.matcapFactor),n.assignTexture(`matcapTexture`,e.matcapTexture,!0),n.assignColor(`parametricRimColorFactor`,e.parametricRimColorFactor),n.assignTexture(`rimMultiplyTexture`,e.rimMultiplyTexture,!0),n.assignPrimitive(`rimLightingMixFactor`,e.rimLightingMixFactor),n.assignPrimitive(`parametricRimFresnelPowerFactor`,e.parametricRimFresnelPowerFactor),n.assignPrimitive(`parametricRimLiftFactor`,e.parametricRimLiftFactor),n.assignPrimitive(`outlineWidthMode`,e.outlineWidthMode),n.assignPrimitive(`outlineWidthFactor`,e.outlineWidthFactor),n.assignTexture(`outlineWidthMultiplyTexture`,e.outlineWidthMultiplyTexture,!1),n.assignColor(`outlineColorFactor`,e.outlineColorFactor),n.assignPrimitive(`outlineLightingMixFactor`,e.outlineLightingMixFactor),n.assignTexture(`uvAnimationMaskTexture`,e.uvAnimationMaskTexture,!1),n.assignPrimitive(`uvAnimationScrollXSpeedFactor`,e.uvAnimationScrollXSpeedFactor),n.assignPrimitive(`uvAnimationScrollYSpeedFactor`,e.uvAnimationScrollYSpeedFactor),n.assignPrimitive(`uvAnimationRotationSpeedFactor`,e.uvAnimationRotationSpeedFactor),n.assignPrimitive(`v0CompatShade`,this.v0CompatShade),n.assignPrimitive(`debugMode`,this.debugMode),yield n.pending})}_setupPrimitive(e,t){let n=this._getMToonExtension(t);n&&(e.renderOrder=this._parseRenderOrder(n)+this.renderOrderOffset,this._generateOutline(e),this._addToMaterialSet(e))}_shouldGenerateOutline(e){return typeof e.outlineWidthMode==`string`&&e.outlineWidthMode!==`none`&&typeof e.outlineWidthFactor==`number`&&e.outlineWidthFactor>0}_generateOutline(e){let t=e.material;if(!(t instanceof tn)||!this._shouldGenerateOutline(t))return;e.material=[t];let n=t.clone();n.name+=` (Outline)`,n.isOutline=!0,n.side=1,e.material.push(n);let r=e.geometry,i=r.index?r.index.count:r.attributes.position.count/3;r.addGroup(0,i,0),r.addGroup(0,i,1)}_addToMaterialSet(e){let t=e.material,n=new Set;Array.isArray(t)?t.forEach(e=>n.add(e)):n.add(t);for(let e of n)this._mToonMaterialSet.add(e)}_parseRenderOrder(e){return(e.transparentWithZWrite?0:19)+(e.renderQueueOffsetNumber??0)}};ec.EXTENSION_NAME=`VRMC_materials_mtoon`;var tc=ec,nc=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),rc=class e{get name(){return e.EXTENSION_NAME}constructor(e){this.parser=e}extendMaterialParams(e,t){return nc(this,null,function*(){let n=this._getHDREmissiveMultiplierExtension(e);n!=null&&(console.warn("VRMMaterialsHDREmissiveMultiplierLoaderPlugin: `VRMC_materials_hdr_emissiveMultiplier` is archived. Use `KHR_materials_emissive_strength` instead."),t.emissiveIntensity=n.emissiveMultiplier)})}_getHDREmissiveMultiplierExtension(t){let n=this.parser.json.materials?.[t];if(n==null){console.warn(`VRMMaterialsHDREmissiveMultiplierLoaderPlugin: Attempt to use materials[${t}] of glTF but the material doesn't exist`);return}let r=n.extensions?.[e.EXTENSION_NAME];if(r!=null)return r}};rc.EXTENSION_NAME=`VRMC_materials_hdr_emissiveMultiplier`;var ic=rc,ac=Object.defineProperty,oc=Object.defineProperties,sc=Object.getOwnPropertyDescriptors,cc=Object.getOwnPropertySymbols,lc=Object.prototype.hasOwnProperty,uc=Object.prototype.propertyIsEnumerable,dc=(e,t,n)=>t in e?ac(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n,fc=(e,t)=>{for(var n in t||={})lc.call(t,n)&&dc(e,n,t[n]);if(cc)for(var n of cc(t))uc.call(t,n)&&dc(e,n,t[n]);return e},pc=(e,t)=>oc(e,sc(t)),mc=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())});function hc(e){return e**2.2}var gc=class{get name(){return`VRMMaterialsV0CompatPlugin`}constructor(e){this.parser=e,this._renderQueueMapTransparent=new Map,this._renderQueueMapTransparentZWrite=new Map;let t=this.parser.json;t.extensionsUsed=t.extensionsUsed??[],t.extensionsUsed.indexOf(`KHR_texture_transform`)===-1&&t.extensionsUsed.push(`KHR_texture_transform`)}beforeRoot(){return mc(this,null,function*(){let e=this.parser.json,t=e.extensions?.VRM?.materialProperties;t&&(this._populateRenderQueueMap(t),t.forEach((t,n)=>{var r;let i=e.materials?.[n];if(i==null)console.warn(`VRMMaterialsV0CompatPlugin: Attempt to use materials[${n}] of glTF but the material doesn't exist`);else if(t.shader===`VRM/MToon`){let r=this._parseV0MToonProperties(t,i);e.materials[n]=r}else if((r=t.shader)!=null&&r.startsWith(`VRM/Unlit`)){let r=this._parseV0UnlitProperties(t,i);e.materials[n]=r}else t.shader===`VRM_USE_GLTFSHADER`||console.warn(`VRMMaterialsV0CompatPlugin: Unknown shader: ${t.shader}`)}))})}_parseV0MToonProperties(e,t){let n=e.keywordMap?._ALPHABLEND_ON??!1,r=e.floatProperties?._ZWrite===1&&n,i=this._v0ParseRenderQueue(e),a=e.keywordMap?._ALPHATEST_ON??!1,o=n?`BLEND`:a?`MASK`:`OPAQUE`,s=a?e.floatProperties?._Cutoff??.5:void 0,c=(e.floatProperties?._CullMode??2)===0,l=this._portTextureTransform(e),u=(e.vectorProperties?._Color??[1,1,1,1]).map((e,t)=>t===3?e:hc(e)),d=e.textureProperties?._MainTex,f=d==null?void 0:{index:d,extensions:fc({},l)},p=e.floatProperties?._BumpScale??1,m=e.textureProperties?._BumpMap,h=m==null?void 0:{index:m,scale:p,extensions:fc({},l)},g=(e.vectorProperties?._EmissionColor??[0,0,0,1]).map(hc),_=e.textureProperties?._EmissionMap,v=_==null?void 0:{index:_,extensions:fc({},l)},y=(e.vectorProperties?._ShadeColor??[.97,.81,.86,1]).map(hc),b=e.textureProperties?._ShadeTexture,x=b==null?void 0:{index:b,extensions:fc({},l)},S=e.floatProperties?._ShadeShift??0,C=e.floatProperties?._ShadeToony??.9;C=P.lerp(C,1,.5+.5*S),S=-S-(1-C);let w=e.floatProperties?._IndirectLightIntensity??.1,T=w?1-w:void 0,E=e.textureProperties?._SphereAdd,D=E==null?void 0:[1,1,1],O=E==null?void 0:{index:E},ee=e.floatProperties?._RimLightingMix??0,k=e.textureProperties?._RimTexture,A=k==null?void 0:{index:k,extensions:fc({},l)},te=(e.vectorProperties?._RimColor??[0,0,0,1]).map(hc),j=e.floatProperties?._RimFresnelPower??1,ne=e.floatProperties?._RimLift??0,re=[`none`,`worldCoordinates`,`screenCoordinates`][e.floatProperties?._OutlineWidthMode??0],ie=e.floatProperties?._OutlineWidth??0;ie=.01*ie;let ae=e.textureProperties?._OutlineWidthTexture,oe=ae==null?void 0:{index:ae,extensions:fc({},l)},M=(e.vectorProperties?._OutlineColor??[0,0,0]).map(hc),N=(e.floatProperties?._OutlineColorMode??0)===1?e.floatProperties?._OutlineLightingMix??1:0,se=e.textureProperties?._UvAnimMaskTexture,ce=se==null?void 0:{index:se,extensions:fc({},l)},F=e.floatProperties?._UvAnimScrollX??0,I=e.floatProperties?._UvAnimScrollY??0;I!=null&&(I=-I);let le=e.floatProperties?._UvAnimRotation??0,L={specVersion:`1.0`,transparentWithZWrite:r,renderQueueOffsetNumber:i,shadeColorFactor:y,shadeMultiplyTexture:x,shadingShiftFactor:S,shadingToonyFactor:C,giEqualizationFactor:T,matcapFactor:D,matcapTexture:O,rimLightingMixFactor:ee,rimMultiplyTexture:A,parametricRimColorFactor:te,parametricRimFresnelPowerFactor:j,parametricRimLiftFactor:ne,outlineWidthMode:re,outlineWidthFactor:ie,outlineWidthMultiplyTexture:oe,outlineColorFactor:M,outlineLightingMixFactor:N,uvAnimationMaskTexture:ce,uvAnimationScrollXSpeedFactor:F,uvAnimationScrollYSpeedFactor:I,uvAnimationRotationSpeedFactor:le};return pc(fc({},t),{pbrMetallicRoughness:{baseColorFactor:u,baseColorTexture:f},normalTexture:h,emissiveTexture:v,emissiveFactor:g,alphaMode:o,alphaCutoff:s,doubleSided:c,extensions:{VRMC_materials_mtoon:L}})}_parseV0UnlitProperties(e,t){let n=e.shader===`VRM/UnlitTransparentZWrite`,r=e.shader===`VRM/UnlitTransparent`||n,i=this._v0ParseRenderQueue(e),a=e.shader===`VRM/UnlitCutout`,o=r?`BLEND`:a?`MASK`:`OPAQUE`,s=a?e.floatProperties?._Cutoff??.5:void 0,c=this._portTextureTransform(e),l=(e.vectorProperties?._Color??[1,1,1,1]).map(hc),u=e.textureProperties?._MainTex,d=u==null?void 0:{index:u,extensions:fc({},c)},f={specVersion:`1.0`,transparentWithZWrite:n,renderQueueOffsetNumber:i,shadeColorFactor:l,shadeMultiplyTexture:d};return pc(fc({},t),{pbrMetallicRoughness:{baseColorFactor:l,baseColorTexture:d},alphaMode:o,alphaCutoff:s,extensions:{VRMC_materials_mtoon:f}})}_portTextureTransform(e){let t=e.vectorProperties?._MainTex;if(t==null)return{};let n=[t?.[0]??0,t?.[1]??0],r=[t?.[2]??1,t?.[3]??1];return n[1]=1-r[1]-n[1],{KHR_texture_transform:{offset:n,scale:r}}}_v0ParseRenderQueue(e){let t=e.shader===`VRM/UnlitTransparentZWrite`,n=e.keywordMap?._ALPHABLEND_ON!=null||e.shader===`VRM/UnlitTransparent`||t,r=e.floatProperties?._ZWrite===1||t,i=0;if(n){let t=e.renderQueue;t!=null&&(i=r?this._renderQueueMapTransparentZWrite.get(t):this._renderQueueMapTransparent.get(t))}return i}_populateRenderQueueMap(e){let t=new Set,n=new Set;e.forEach(e=>{let r=e.shader===`VRM/UnlitTransparentZWrite`,i=e.keywordMap?._ALPHABLEND_ON!=null||e.shader===`VRM/UnlitTransparent`||r,a=e.floatProperties?._ZWrite===1||r;if(i){let r=e.renderQueue;r!=null&&(a?n.add(r):t.add(r))}}),t.size>10&&console.warn(`VRMMaterialsV0CompatPlugin: This VRM uses ${t.size} render queues for Transparent materials while VRM 1.0 only supports up to 10 render queues. The model might not be rendered correctly.`),n.size>10&&console.warn(`VRMMaterialsV0CompatPlugin: This VRM uses ${n.size} render queues for TransparentZWrite materials while VRM 1.0 only supports up to 10 render queues. The model might not be rendered correctly.`),Array.from(t).sort().forEach((e,n)=>{let r=Math.min(Math.max(n-t.size+1,-9),0);this._renderQueueMapTransparent.set(e,r)}),Array.from(n).sort().forEach((e,t)=>{let n=Math.min(Math.max(t,0),9);this._renderQueueMapTransparentZWrite.set(e,n)})}},_c=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),el=new j,tl=class extends B{constructor(t){super(),this._attrPosition=new D(new Float32Array([0,0,0,0,0,0]),3),this._attrPosition.setUsage(N);let n=new e;n.setAttribute(`position`,this._attrPosition);let r=new R({color:0xff00ff,depthTest:!1,depthWrite:!1});this._line=new nt(n,r),this.add(this._line),this.constraint=t}updateMatrixWorld(e){el.setFromMatrixPosition(this.constraint.destination.matrixWorld),this._attrPosition.setXYZ(0,el.x,el.y,el.z),this.constraint.source&&el.setFromMatrixPosition(this.constraint.source.matrixWorld),this._attrPosition.setXYZ(1,el.x,el.y,el.z),this._attrPosition.needsUpdate=!0,super.updateMatrixWorld(e)}};function nl(e,t){return t.set(e.elements[12],e.elements[13],e.elements[14])}var rl=new j,il=new j;function al(e,t){return e.decompose(rl,t,il),t}function ol(e){return e.invert?e.invert():e.inverse(),e}var sl=class{constructor(e,t){this.destination=e,this.source=t,this.weight=1}},cl=new j,ll=new j,ul=new j,dl=new z,fl=new z,pl=new z,ml=class extends sl{get aimAxis(){return this._aimAxis}set aimAxis(e){this._aimAxis=e,this._v3AimAxis.set(e===`PositiveX`?1:e===`NegativeX`?-1:0,e===`PositiveY`?1:e===`NegativeY`?-1:0,e===`PositiveZ`?1:e===`NegativeZ`?-1:0)}get dependencies(){let e=new Set([this.source]);return this.destination.parent&&e.add(this.destination.parent),e}constructor(e,t){super(e,t),this._aimAxis=`PositiveX`,this._v3AimAxis=new j(1,0,0),this._dstRestQuat=new z}setInitState(){this._dstRestQuat.copy(this.destination.quaternion)}update(){this.destination.updateWorldMatrix(!0,!1),this.source.updateWorldMatrix(!0,!1);let e=dl.identity(),t=fl.identity();this.destination.parent&&(al(this.destination.parent.matrixWorld,e),ol(t.copy(e)));let n=cl.copy(this._v3AimAxis).applyQuaternion(this._dstRestQuat).applyQuaternion(e),r=nl(this.source.matrixWorld,ll).sub(nl(this.destination.matrixWorld,ul)).normalize(),i=pl.setFromUnitVectors(n,r).premultiply(t).multiply(e).multiply(this._dstRestQuat);this.destination.quaternion.copy(this._dstRestQuat).slerp(i,this.weight)}};function hl(e,t){let n=[e],r=e.parent;for(;r!==null;)n.unshift(r),r=r.parent;n.forEach(e=>{t(e)})}var gl=class{constructor(){this._constraints=new Set,this._objectConstraintsMap=new Map}get constraints(){return this._constraints}addConstraint(e){this._constraints.add(e);let t=this._objectConstraintsMap.get(e.destination);t??(t=new Set,this._objectConstraintsMap.set(e.destination,t)),t.add(e)}deleteConstraint(e){this._constraints.delete(e),this._objectConstraintsMap.get(e.destination).delete(e)}setInitState(){let e=new Set,t=new Set;for(let n of this._constraints)this._processConstraint(n,e,t,e=>e.setInitState())}update(){let e=new Set,t=new Set;for(let n of this._constraints)this._processConstraint(n,e,t,e=>e.update())}_processConstraint(e,t,n,r){if(n.has(e))return;if(t.has(e))throw Error(`VRMNodeConstraintManager: Circular dependency detected while updating constraints`);t.add(e);let i=e.dependencies;for(let e of i)hl(e,e=>{let i=this._objectConstraintsMap.get(e);if(i)for(let e of i)this._processConstraint(e,t,n,r)});r(e),n.add(e)}},_l=new z,eu=new z,tu=class extends sl{get dependencies(){return new Set([this.source])}constructor(e,t){super(e,t),this._dstRestQuat=new z,this._invSrcRestQuat=new z}setInitState(){this._dstRestQuat.copy(this.destination.quaternion),ol(this._invSrcRestQuat.copy(this.source.quaternion))}update(){let e=_l.copy(this._invSrcRestQuat).multiply(this.source.quaternion),t=eu.copy(this._dstRestQuat).multiply(e);this.destination.quaternion.copy(this._dstRestQuat).slerp(t,this.weight)}},nu=new j,ru=new z,iu=new z,au=class extends sl{get rollAxis(){return this._rollAxis}set rollAxis(e){this._rollAxis=e,this._v3RollAxis.set(+(e===`X`),+(e===`Y`),+(e===`Z`))}get dependencies(){return new Set([this.source])}constructor(e,t){super(e,t),this._rollAxis=`X`,this._v3RollAxis=new j(1,0,0),this._dstRestQuat=new z,this._invDstRestQuat=new z,this._invSrcRestQuatMulDstRestQuat=new z}setInitState(){this._dstRestQuat.copy(this.destination.quaternion),ol(this._invDstRestQuat.copy(this._dstRestQuat)),ol(this._invSrcRestQuatMulDstRestQuat.copy(this.source.quaternion)).multiply(this._dstRestQuat)}update(){let e=ru.copy(this._invDstRestQuat).multiply(this.source.quaternion).multiply(this._invSrcRestQuatMulDstRestQuat),t=nu.copy(this._v3RollAxis).applyQuaternion(e),n=iu.setFromUnitVectors(t,this._v3RollAxis).premultiply(this._dstRestQuat).multiply(e);this.destination.quaternion.copy(this._dstRestQuat).slerp(n,this.weight)}},ou=new Set([`1.0`,`1.0-beta`]),su=class e{get name(){return e.EXTENSION_NAME}constructor(e,t){this.parser=e,this.helperRoot=t?.helperRoot}afterRoot(e){return _c(this,null,function*(){e.userData.vrmNodeConstraintManager=yield this._import(e)})}_import(t){return _c(this,null,function*(){let n=this.parser.json;if(n.extensionsUsed?.indexOf(e.EXTENSION_NAME)===-1)return null;let r=new gl,i=yield this.parser.getDependencies(`node`);return i.forEach((t,a)=>{let o=n.nodes[a]?.extensions?.[e.EXTENSION_NAME];if(o==null)return;let s=o.specVersion;if(!ou.has(s)){console.warn(`VRMNodeConstraintLoaderPlugin: Unknown ${e.EXTENSION_NAME} specVersion "${s}"`);return}let c=o.constraint;if(c.roll!=null){let e=this._importRollConstraint(t,i,c.roll);r.addConstraint(e)}else if(c.aim!=null){let e=this._importAimConstraint(t,i,c.aim);r.addConstraint(e)}else if(c.rotation!=null){let e=this._importRotationConstraint(t,i,c.rotation);r.addConstraint(e)}}),t.scene.updateMatrixWorld(),r.setInitState(),r})}_importRollConstraint(e,t,n){let{source:r,rollAxis:i,weight:a}=n,o=new au(e,t[r]);if(i!=null&&(o.rollAxis=i),a!=null&&(o.weight=a),this.helperRoot){let e=new tl(o);this.helperRoot.add(e)}return o}_importAimConstraint(e,t,n){let{source:r,aimAxis:i,weight:a}=n,o=new ml(e,t[r]);if(i!=null&&(o.aimAxis=i),a!=null&&(o.weight=a),this.helperRoot){let e=new tl(o);this.helperRoot.add(e)}return o}_importRotationConstraint(e,t,n){let{source:r,weight:i}=n,a=new tu(e,t[r]);if(i!=null&&(a.weight=i),this.helperRoot){let e=new tl(a);this.helperRoot.add(e)}return a}};su.EXTENSION_NAME=`VRMC_node_constraint`;var cu=su,lu=(e,t,n)=>new Promise((r,i)=>{var a=e=>{try{s(n.next(e))}catch(e){i(e)}},o=e=>{try{s(n.throw(e))}catch(e){i(e)}},s=e=>e.done?r(e.value):Promise.resolve(e.value).then(a,o);s((n=n.apply(e,t)).next())}),uu=class{},du=new j,fu=new j,pu=class extends uu{get type(){return`capsule`}constructor(e){super(),this.offset=e?.offset??new j(0,0,0),this.tail=e?.tail??new j(0,0,0),this.radius=e?.radius??0,this.inside=e?.inside??!1}calculateCollision(e,t,n,r){du.setFromMatrixPosition(e),fu.subVectors(this.tail,this.offset).applyMatrix4(e),fu.sub(du);let i=fu.lengthSq();r.copy(t).sub(du);let a=fu.dot(r);a<=0||(i<=a||fu.multiplyScalar(a/i),r.sub(fu));let o=r.length(),s=this.inside?this.radius-n-o:o-n-this.radius;return s<0&&(r.multiplyScalar(1/o),this.inside&&r.negate()),s}},mu=new j,hu=new G,gu=class extends uu{get type(){return`plane`}constructor(e){super(),this.offset=e?.offset??new j(0,0,0),this.normal=e?.normal??new j(0,0,1)}calculateCollision(e,t,n,r){r.setFromMatrixPosition(e),r.negate().add(t),hu.getNormalMatrix(e),mu.copy(this.normal).applyNormalMatrix(hu).normalize();let i=r.dot(mu)-n;return r.copy(mu),i}},_u=new j,ed=class extends uu{get type(){return`sphere`}constructor(e){super(),this.offset=e?.offset??new j(0,0,0),this.radius=e?.radius??0,this.inside=e?.inside??!1}calculateCollision(e,t,n,r){r.subVectors(t,_u.setFromMatrixPosition(e));let i=r.length(),a=this.inside?this.radius-n-i:i-n-this.radius;return a<0&&(r.multiplyScalar(1/i),this.inside&&r.negate()),a}},td=new j,nd=class extends e{constructor(e){super(),this.worldScale=1,this._currentRadius=0,this._currentOffset=new j,this._currentTail=new j,this._shape=e,this._attrPos=new D(new Float32Array(396),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(264),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1,t=this._shape.radius/this.worldScale;this._currentRadius!==t&&(this._currentRadius=t,e=!0),this._currentOffset.equals(this._shape.offset)||(this._currentOffset.copy(this._shape.offset),e=!0);let n=td.copy(this._shape.tail).divideScalar(this.worldScale);this._currentTail.distanceToSquared(n)>1e-10&&(this._currentTail.copy(n),e=!0),e&&this._buildPosition()}_buildPosition(){td.copy(this._currentTail).sub(this._currentOffset);let e=td.length()/this._currentRadius;for(let t=0;t<=16;t++){let n=t/16*Math.PI;this._attrPos.setXYZ(t,-Math.sin(n),-Math.cos(n),0),this._attrPos.setXYZ(17+t,e+Math.sin(n),Math.cos(n),0),this._attrPos.setXYZ(34+t,-Math.sin(n),0,-Math.cos(n)),this._attrPos.setXYZ(51+t,e+Math.sin(n),0,Math.cos(n))}for(let t=0;t<32;t++){let n=t/16*Math.PI;this._attrPos.setXYZ(68+t,0,Math.sin(n),Math.cos(n)),this._attrPos.setXYZ(100+t,e,Math.sin(n),Math.cos(n))}let t=Math.atan2(td.y,Math.sqrt(td.x*td.x+td.z*td.z)),n=-Math.atan2(td.z,td.x);this.rotateZ(t),this.rotateY(n),this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentOffset.x,this._currentOffset.y,this._currentOffset.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<34;e++){let t=(e+1)%34;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(68+e*2,34+e,34+t)}for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(136+e*2,68+e,68+t),this._attrIndex.setXY(200+e*2,100+e,100+t)}this._attrIndex.needsUpdate=!0}},rd=class extends e{constructor(e){super(),this.worldScale=1,this._currentOffset=new j,this._currentNormal=new j,this._shape=e,this._attrPos=new D(new Float32Array(18),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(10),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1;this._currentOffset.equals(this._shape.offset)||(this._currentOffset.copy(this._shape.offset),e=!0),this._currentNormal.equals(this._shape.normal)||(this._currentNormal.copy(this._shape.normal),e=!0),e&&this._buildPosition()}_buildPosition(){this._attrPos.setXYZ(0,-.5,-.5,0),this._attrPos.setXYZ(1,.5,-.5,0),this._attrPos.setXYZ(2,.5,.5,0),this._attrPos.setXYZ(3,-.5,.5,0),this._attrPos.setXYZ(4,0,0,0),this._attrPos.setXYZ(5,0,0,.25),this.translate(this._currentOffset.x,this._currentOffset.y,this._currentOffset.z),this.lookAt(this._currentNormal),this._attrPos.needsUpdate=!0}_buildIndex(){this._attrIndex.setXY(0,0,1),this._attrIndex.setXY(2,1,2),this._attrIndex.setXY(4,2,3),this._attrIndex.setXY(6,3,0),this._attrIndex.setXY(8,4,5),this._attrIndex.needsUpdate=!0}},id=class extends e{constructor(e){super(),this.worldScale=1,this._currentRadius=0,this._currentOffset=new j,this._shape=e,this._attrPos=new D(new Float32Array(288),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(192),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1,t=this._shape.radius/this.worldScale;this._currentRadius!==t&&(this._currentRadius=t,e=!0),this._currentOffset.equals(this._shape.offset)||(this._currentOffset.copy(this._shape.offset),e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<32;e++){let t=e/16*Math.PI;this._attrPos.setXYZ(e,Math.cos(t),Math.sin(t),0),this._attrPos.setXYZ(32+e,0,Math.cos(t),Math.sin(t)),this._attrPos.setXYZ(64+e,Math.sin(t),0,Math.cos(t))}this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentOffset.x,this._currentOffset.y,this._currentOffset.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(64+e*2,32+e,32+t),this._attrIndex.setXY(128+e*2,64+e,64+t)}this._attrIndex.needsUpdate=!0}},ad=new j,od=class extends B{constructor(e){if(super(),this.matrixAutoUpdate=!1,this.collider=e,this.collider.shape instanceof ed)this._geometry=new id(this.collider.shape);else if(this.collider.shape instanceof pu)this._geometry=new nd(this.collider.shape);else if(this.collider.shape instanceof gu)this._geometry=new rd(this.collider.shape);else throw Error(`VRMSpringBoneColliderHelper: Unknown collider shape type detected`);let t=new R({color:0xff00ff,depthTest:!1,depthWrite:!1});this._line=new pe(this._geometry,t),this.add(this._line)}dispose(){this._geometry.dispose()}updateMatrixWorld(e){this.collider.updateWorldMatrix(!0,!1),this.matrix.copy(this.collider.matrixWorld);let t=this.matrix.elements;this._geometry.worldScale=ad.set(t[0],t[1],t[2]).length(),this._geometry.update(),super.updateMatrixWorld(e)}},sd=class extends e{constructor(e){super(),this.worldScale=1,this._currentRadius=0,this._currentTail=new j,this._springBone=e,this._attrPos=new D(new Float32Array(294),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(194),1),this.setIndex(this._attrIndex),this._buildIndex(),this.update()}update(){let e=!1,t=this._springBone.settings.hitRadius/this.worldScale;this._currentRadius!==t&&(this._currentRadius=t,e=!0),this._currentTail.equals(this._springBone.initialLocalChildPosition)||(this._currentTail.copy(this._springBone.initialLocalChildPosition),e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<32;e++){let t=e/16*Math.PI;this._attrPos.setXYZ(e,Math.cos(t),Math.sin(t),0),this._attrPos.setXYZ(32+e,0,Math.cos(t),Math.sin(t)),this._attrPos.setXYZ(64+e,Math.sin(t),0,Math.cos(t))}this.scale(this._currentRadius,this._currentRadius,this._currentRadius),this.translate(this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.setXYZ(96,0,0,0),this._attrPos.setXYZ(97,this._currentTail.x,this._currentTail.y,this._currentTail.z),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<32;e++){let t=(e+1)%32;this._attrIndex.setXY(e*2,e,t),this._attrIndex.setXY(64+e*2,32+e,32+t),this._attrIndex.setXY(128+e*2,64+e,64+t)}this._attrIndex.setXY(192,96,97),this._attrIndex.needsUpdate=!0}},cd=new j,ld=class extends B{constructor(e){super(),this.matrixAutoUpdate=!1,this.springBone=e,this._geometry=new sd(this.springBone);let t=new R({color:0xffff00,depthTest:!1,depthWrite:!1});this._line=new pe(this._geometry,t),this.add(this._line)}dispose(){this._geometry.dispose()}updateMatrixWorld(e){this.springBone.bone.updateWorldMatrix(!0,!1),this.matrix.copy(this.springBone.bone.matrixWorld);let t=this.matrix.elements;this._geometry.worldScale=cd.set(t[0],t[1],t[2]).length(),this._geometry.update(),super.updateMatrixWorld(e)}},ud=new j(1,0,0),dd=new j(0,1,0),fd=new j(0,-1,0),pd=new z,md=class{get internalTotalRotationCache(){return this._totalRotationCache}constructor(){this.rotation=new z,this._totalRotationCache=new z,this._totalRotationInvCache=new z}internalPrecalcRotation(e,t){t.equals(fd)?pd.setFromAxisAngle(ud,Math.PI):pd.setFromUnitVectors(dd,t),this._totalRotationCache.copy(e).multiply(pd).multiply(this.rotation),this._totalRotationInvCache.copy(this._totalRotationCache).invert()}},hd=Math.sqrt(2**-52),gd=class extends md{constructor(e){super(),this.angle=P.clamp(e?.angle??Math.PI,0,Math.PI),this.rotation=e?.rotation??new z}calculateLimit(e){e.applyQuaternion(this._totalRotationInvCache);let t=Math.cos(this.angle),n=!1;if(e.y<t){n=!0;let r=1-e.y*e.y;if(r<hd)e.x=0,e.z=Math.sqrt(1-t*t);else{let n=Math.sqrt((1-t*t)/r);e.x*=n,e.z*=n}e.y=t}return e.applyQuaternion(this._totalRotationCache),n}},_d=4,Y=4*_d,ef=class extends e{constructor(e){super(),this._limit=e,this._currentAngle=e.angle,this._attrPos=new D(new Float32Array(3*(Y+1)),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(2*(Y+4)),1),this.setIndex(this._attrIndex),this._buildIndex(),this._buildPosition()}update(){let e=!1;this._currentAngle!==this._limit.angle&&(this._currentAngle=this._limit.angle,e=!0),e&&this._buildPosition()}_buildPosition(){let e=Math.cos(this._currentAngle),t=Math.sin(this._currentAngle);for(let n=0;n<Y;n++){let r=2*Math.PI*(n/Y);this._attrPos.setXYZ(n,t*Math.cos(r),e,t*Math.sin(r))}this._attrPos.setXYZ(Y,0,0,0),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<Y;e++){let t=(e+1)%Y;this._attrIndex.setXY(e*2,e,t)}this._attrIndex.setXY(Y*2,Y,0),this._attrIndex.setXY(Y*2+2,Y,_d),this._attrIndex.setXY(Y*2+4,Y,2*_d),this._attrIndex.setXY(Y*2+6,Y,3*_d),this._attrIndex.needsUpdate=!0}},tf=Math.sqrt(2**-52),nf=class extends md{constructor(e){super(),this.angle=P.clamp(e?.angle??Math.PI,0,Math.PI),this.rotation=e?.rotation??new z}calculateLimit(e){e.applyQuaternion(this._totalRotationInvCache);let t=!1,n=e.y*e.y+e.z*e.z;if(n<tf)t=!0,e.set(0,1,0);else{if(e.x!==0){t=!0;let r=1/Math.sqrt(n);e.set(0,e.y*r,e.z*r)}let r=Math.cos(this.angle);if(e.y<r){t=!0;let n=Math.sqrt(1-r*r),i=e.z<0?-1:1;e.y=r,e.z=n*i}}return e.applyQuaternion(this._totalRotationCache),t}},rf=17,af=class extends e{constructor(e){super(),this._limit=e,this._currentAngle=e.angle,this._attrPos=new D(new Float32Array(3*(rf+1)),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(2*(rf+1)),1),this.setIndex(this._attrIndex),this._buildIndex(),this._buildPosition()}update(){let e=!1;this._currentAngle!==this._limit.angle&&(this._currentAngle=this._limit.angle,e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<rf;e++){let t=this._currentAngle*(2*(e/(rf-1))-1);this._attrPos.setXYZ(e,0,Math.cos(t),Math.sin(t))}this._attrPos.setXYZ(rf,0,0,0),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<rf-1;e++)this._attrIndex.setXY(e*2,e,e+1);this._attrIndex.setXY(rf*2-2,rf-1,rf),this._attrIndex.setXY(rf*2,rf,0),this._attrIndex.needsUpdate=!0}},of=Math.sqrt(2**-52),sf=class extends md{constructor(e){super(),this.pitch=P.clamp(e?.pitch??Math.PI,0,Math.PI),this.yaw=P.clamp(e?.yaw??Math.PI/2,0,Math.PI/2),this.rotation=e?.rotation??new z}calculateLimit(e){e.applyQuaternion(this._totalRotationInvCache);let t=!1,n;n=e.y<-1+of?Math.PI:Math.abs(e.x)>1-of?0:Math.atan2(e.z,e.y);let r=Math.asin(P.clamp(e.x,-1,1));Math.abs(n)>this.pitch&&(t=!0,n=this.pitch*Math.sign(n)),Math.abs(r)>this.yaw&&(t=!0,r=this.yaw*Math.sign(r));let i=Math.cos(r),a=Math.sin(r);return e.set(a,i*Math.cos(n),i*Math.sin(n)),e.applyQuaternion(this._totalRotationCache),t}},X=17,cf=class extends e{constructor(e){super(),this._limit=e,this._currentPitch=e.pitch,this._currentYaw=e.yaw,this._attrPos=new D(new Float32Array(3*(X+4*(X-1)+1)),3),this.setAttribute(`position`,this._attrPos),this._attrIndex=new D(new Uint16Array(2*(5*(X-1)+6)),1),this.setIndex(this._attrIndex),this._buildIndex(),this._buildPosition()}update(){let e=!1;this._currentPitch!==this._limit.pitch&&(this._currentPitch=this._limit.pitch,e=!0),this._currentYaw!==this._limit.yaw&&(this._currentYaw=this._limit.yaw,e=!0),e&&this._buildPosition()}_buildPosition(){for(let e=0;e<X;e++){let t=this._currentPitch*(2*(e/(X-1))-1);this._attrPos.setXYZ(e,0,Math.cos(t),Math.sin(t))}{let e=Math.cos(this._currentYaw),t=Math.sin(this._currentYaw);for(let n=0;n<X-1;n++){let r=this._currentPitch*(2*(n/(X-1))-1),i=Math.cos(r),a=Math.sin(r);this._attrPos.setXYZ(X+n,t,e*i,e*a),this._attrPos.setXYZ(X+2*(X-1)+n,-t,e*i,-e*a)}}{let e=Math.cos(this._currentPitch),t=Math.sin(this._currentPitch);for(let n=0;n<X-1;n++){let r=this._currentYaw*(2*(n/(X-1))-1),i=Math.cos(r),a=Math.sin(r);this._attrPos.setXYZ(X+X-1+n,-a,i*e,i*t),this._attrPos.setXYZ(X+3*(X-1)+n,a,i*e,-i*t)}}this._attrPos.setXYZ(X+4*(X-1),0,0,0),this._attrPos.needsUpdate=!0}_buildIndex(){for(let e=0;e<X-1;e++)this._attrIndex.setXY(e*2,e,e+1);for(let e=0;e<4*(X-1);e++){let t=(e+1)%(4*(X-1));this._attrIndex.setXY(2*(X-1+e),X+e,X+t)}this._attrIndex.setXY(2*(5*(X-1)),X+4*(X-1),0),this._attrIndex.setXY(2*(5*(X-1)+1),X+4*(X-1),X-1),this._attrIndex.setXY(2*(5*(X-1)+2),X+4*(X-1),X),this._attrIndex.setXY(2*(5*(X-1)+3),X+4*(X-1),X+(X-1)),this._attrIndex.setXY(2*(5*(X-1)+4),X+4*(X-1),X+2*(X-1)),this._attrIndex.setXY(2*(5*(X-1)+5),X+4*(X-1),X+3*(X-1)),this._attrIndex.needsUpdate=!0}},lf=new j,uf=new j,df=class extends B{constructor(e,t){if(super(),this.matrixAutoUpdate=!1,this.limit=e,this.joint=t,this.limit instanceof gd)this._geometry=new ef(this.limit);else if(this.limit instanceof nf)this._geometry=new af(this.limit);else if(this.limit instanceof sf)this._geometry=new cf(this.limit);else throw Error(`VRMSpringBoneLimitHelper: Unknown limit type detected`);let n=new R({color:65535,depthTest:!1,depthWrite:!1});this._line=new pe(this._geometry,n),this.add(this._line)}dispose(){this._geometry.dispose()}updateMatrixWorld(e){this.joint.bone.updateWorldMatrix(!0,!1),this.joint.bone.getWorldPosition(lf),uf.setScalar(.5*this.joint.worldSpaceBoneLength),this.matrix.compose(lf,this.limit.internalTotalRotationCache,uf),this._geometry.update(),super.updateMatrixWorld(e)}},ff=class extends u{constructor(e){super(),this.colliderMatrix=new k,this.shape=e}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),pf(this.colliderMatrix,this.matrixWorld,this.shape.offset)}};function pf(e,t,n){let r=t.elements;e.copy(t),n&&(e.elements[12]=r[0]*n.x+r[4]*n.y+r[8]*n.z+r[12],e.elements[13]=r[1]*n.x+r[5]*n.y+r[9]*n.z+r[13],e.elements[14]=r[2]*n.x+r[6]*n.y+r[10]*n.z+r[14])}var mf=new k;function hf(e){return e.invert?e.invert():e.getInverse(mf.copy(e)),e}var gf=class{constructor(e){this._inverseCache=new k,this._shouldUpdateInverse=!0,this.matrix=e;let t={set:(e,t,n)=>(this._shouldUpdateInverse=!0,e[t]=n,!0)};this._originalElements=e.elements,e.elements=new Proxy(e.elements,t)}get inverse(){return this._shouldUpdateInverse&&=(hf(this._inverseCache.copy(this.matrix)),!1),this._inverseCache}revert(){this.matrix.elements=this._originalElements}},_f=new j,ep=new j;function tp(e,t){return e.matrixWorld.decompose(_f,t,ep),t}var np=new k,rp=new j,ip=new j,ap=new z,op=new k,sp=new k,cp=new j,lp=new j,up=class{constructor(e,t,n={},r=[]){this._currentTail=new j,this._prevTail=new j,this._boneAxis=new j,this._worldSpaceBoneLength=0,this._center=null,this._initialLocalMatrix=new k,this._initialLocalRotation=new z,this._initialLocalChildPosition=new j,this.bone=e,this.bone.matrixAutoUpdate=!1,this.child=t,this.settings={hitRadius:n.hitRadius??0,stiffness:n.stiffness??1,gravityPower:n.gravityPower??0,gravityDir:n.gravityDir?.clone()??new j(0,-1,0),dragForce:n.dragForce??.4},this.limit=null,this.colliderGroups=r}get worldSpaceBoneLength(){return this._worldSpaceBoneLength}get dependencies(){let e=new Set,t=this.bone.parent;t&&e.add(t);for(let t=0;t<this.colliderGroups.length;t++)for(let n=0;n<this.colliderGroups[t].colliders.length;n++)e.add(this.colliderGroups[t].colliders[n]);return e}get center(){return this._center}set center(e){var t;(t=this._center)!=null&&t.userData.inverseCacheProxy&&(this._center.userData.inverseCacheProxy.revert(),delete this._center.userData.inverseCacheProxy),this._center=e,this._center&&(this._center.userData.inverseCacheProxy||(this._center.userData.inverseCacheProxy=new gf(this._center.matrixWorld)))}get initialLocalChildPosition(){return this._initialLocalChildPosition}get _parentMatrixWorld(){return this.bone.parent?this.bone.parent.matrixWorld:np}setInitState(){this._initialLocalMatrix.copy(this.bone.matrix),this._initialLocalRotation.copy(this.bone.quaternion),this.child?this._initialLocalChildPosition.copy(this.child.position):this._initialLocalChildPosition.copy(this.bone.position).normalize().multiplyScalar(.07);let e=this._getMatrixWorldToCenter();this.bone.localToWorld(this._currentTail.copy(this._initialLocalChildPosition)).applyMatrix4(e),this._prevTail.copy(this._currentTail),this._boneAxis.copy(this._initialLocalChildPosition).normalize()}reset(){this.bone.quaternion.copy(this._initialLocalRotation),this.bone.updateMatrix(),this.bone.matrixWorld.multiplyMatrices(this._parentMatrixWorld,this.bone.matrix);let e=this._getMatrixWorldToCenter();this.bone.localToWorld(this._currentTail.copy(this._initialLocalChildPosition)).applyMatrix4(e),this._prevTail.copy(this._currentTail)}update(e){var t;if(e<=0)return;this._calcWorldSpaceBoneLength(),op.copy(this._parentMatrixWorld).multiply(this._initialLocalMatrix),sp.copy(op).invert(),cp.setFromMatrixPosition(this.bone.matrixWorld),this.limit&&(this.bone.parent?tp(this.bone.parent,ap):ap.identity(),ap.multiply(this._initialLocalRotation).normalize(),this.limit.internalPrecalcRotation(ap,this._boneAxis));let n=ip.copy(this._boneAxis).transformDirection(op);lp.copy(this._currentTail).add(rp.subVectors(this._currentTail,this._prevTail).multiplyScalar(1-this.settings.dragForce)).applyMatrix4(this._getMatrixCenterToWorld()).addScaledVector(n,this.settings.stiffness*e).addScaledVector(this.settings.gravityDir,this.settings.gravityPower*e),lp.sub(cp).normalize(),(t=this.limit)==null||t.calculateLimit(lp),lp.multiplyScalar(this._worldSpaceBoneLength).add(cp),this._collision(lp),this._prevTail.copy(this._currentTail),this._currentTail.copy(lp).applyMatrix4(this._getMatrixWorldToCenter()),this.bone.quaternion.setFromUnitVectors(this._boneAxis,rp.copy(lp).applyMatrix4(sp).normalize()).premultiply(this._initialLocalRotation),this.bone.updateMatrix(),this.bone.matrixWorld.multiplyMatrices(this._parentMatrixWorld,this.bone.matrix)}_collision(e){var t;for(let n=0;n<this.colliderGroups.length;n++)for(let r=0;r<this.colliderGroups[n].colliders.length;r++){let i=this.colliderGroups[n].colliders[r],a=i.shape.calculateCollision(i.colliderMatrix,e,this.settings.hitRadius,rp);a<0&&(e.addScaledVector(rp,-a),e.sub(cp).normalize(),(t=this.limit)==null||t.calculateLimit(e),e.multiplyScalar(this._worldSpaceBoneLength).add(cp))}}_calcWorldSpaceBoneLength(){rp.setFromMatrixPosition(this.bone.matrixWorld),this.child?ip.setFromMatrixPosition(this.child.matrixWorld):(ip.copy(this._initialLocalChildPosition),ip.applyMatrix4(this.bone.matrixWorld)),this._worldSpaceBoneLength=rp.sub(ip).length()}_getMatrixCenterToWorld(){return this._center?this._center.matrixWorld:np}_getMatrixWorldToCenter(){return this._center?this._center.userData.inverseCacheProxy.inverse:np}};function dp(e,t){let n=[],r=e;for(;r!==null;)n.unshift(r),r=r.parent;n.forEach(e=>{t(e)})}function fp(e,t){e.children.forEach(e=>{t(e)||fp(e,t)})}function pp(e){let t=new Map;for(let n of e){let r=n;do{let n=(t.get(r)??0)+1;if(n===e.size)return r;t.set(r,n),r=r.parent}while(r!==null)}return null}var mp=class{constructor(){this._joints=new Set,this._sortedJoints=[],this._hasWarnedCircularDependency=!1,this._ancestors=[],this._objectSpringBonesMap=new Map,this._isSortedJointsDirty=!1,this._relevantChildrenUpdated=this._relevantChildrenUpdated.bind(this)}get joints(){return this._joints}get springBones(){return console.warn(`VRMSpringBoneManager: springBones is deprecated. use joints instead.`),this._joints}get colliderGroups(){let e=new Set;return this._joints.forEach(t=>{t.colliderGroups.forEach(t=>{e.add(t)})}),Array.from(e)}get colliders(){let e=new Set;return this.colliderGroups.forEach(t=>{t.colliders.forEach(t=>{e.add(t)})}),Array.from(e)}addJoint(e){this._joints.add(e);let t=this._objectSpringBonesMap.get(e.bone);t??(t=new Set,this._objectSpringBonesMap.set(e.bone,t)),t.add(e),this._isSortedJointsDirty=!0}addSpringBone(e){console.warn(`VRMSpringBoneManager: addSpringBone() is deprecated. use addJoint() instead.`),this.addJoint(e)}deleteJoint(e){this._joints.delete(e),this._objectSpringBonesMap.get(e.bone).delete(e),this._isSortedJointsDirty=!0}deleteSpringBone(e){console.warn(`VRMSpringBoneManager: deleteSpringBone() is deprecated. use deleteJoint() instead.`),this.deleteJoint(e)}setInitState(){this._sortJoints();for(let e=0;e<this._sortedJoints.length;e++){let t=this._sortedJoints[e];t.bone.updateMatrix(),t.bone.updateWorldMatrix(!1,!1),t.setInitState()}}reset(){this._sortJoints();for(let e=0;e<this._sortedJoints.length;e++){let t=this._sortedJoints[e];t.bone.updateMatrix(),t.bone.updateWorldMatrix(!1,!1),t.reset()}}update(e){this._sortJoints();for(let e=0;e<this._ancestors.length;e++)this._ancestors[e].updateWorldMatrix(e===0,!1);for(let t=0;t<this._sortedJoints.length;t++){let n=this._sortedJoints[t];n.bone.updateMatrix(),n.bone.updateWorldMatrix(!1,!1),n.update(e),fp(n.bone,this._relevantChildrenUpdated)}}_sortJoints(){if(!this._isSortedJointsDirty)return;let e=[],t=new Set,n=new Set,r=new Set;for(let i of this._joints)this._insertJointSort(i,t,n,e,r);this._sortedJoints=e;let i=pp(r);this._ancestors=[],i&&(this._ancestors.push(i),fp(i,e=>(this._objectSpringBonesMap.get(e)?.size??0)>0||(this._ancestors.push(e),!1))),this._isSortedJointsDirty=!1}_insertJointSort(e,t,n,r,i){if(n.has(e))return;if(t.has(e)){this._hasWarnedCircularDependency||=(console.warn(`VRMSpringBoneManager: Circular dependency detected`),!0);return}t.add(e);let a=e.dependencies;for(let e of a){let a=!1,o=null;dp(e,e=>{let s=this._objectSpringBonesMap.get(e);if(s)for(let e of s)a=!0,this._insertJointSort(e,t,n,r,i);else a||(o=e)}),o&&i.add(o)}r.push(e),n.add(e)}_relevantChildrenUpdated(e){return(this._objectSpringBonesMap.get(e)?.size??0)>0||(e.updateWorldMatrix(!1,!1),!1)}},hp=`VRMC_springBone_extended_collider`,gp=`VRMC_springBone_limit`,_p=new Set([`1.0`,`1.0-beta`]),em=new Set([`1.0`]),tm=new Set([`1.0`,`1.0-draft`]),nm=class e{get name(){return e.EXTENSION_NAME}constructor(e,t){this.parser=e,this.jointHelperRoot=t?.jointHelperRoot,this.colliderHelperRoot=t?.colliderHelperRoot,this.limitHelperRoot=t?.limitHelperRoot,this.useExtendedColliders=t?.useExtendedColliders??!0,this.useLimits=t?.useLimits??!0}afterRoot(e){return lu(this,null,function*(){e.userData.vrmSpringBoneManager=yield this._import(e)})}_import(e){return lu(this,null,function*(){return(yield this._v1Import(e))??(yield this._v0Import(e))??null})}_v1Import(t){return lu(this,null,function*(){var n;let r=t.parser.json;if(r.extensionsUsed?.indexOf(e.EXTENSION_NAME)===-1)return null;let i=new mp,a=yield t.parser.getDependencies(`node`),o=r.extensions?.[e.EXTENSION_NAME];if(!o)return null;let s=o.specVersion;if(!_p.has(s))return console.warn(`VRMSpringBoneLoaderPlugin: Unknown ${e.EXTENSION_NAME} specVersion "${s}"`),null;let c=o.colliders?.map((t,n)=>{let r=a[t.node];if(r==null)return console.warn(`VRMSpringBoneLoaderPlugin: The collider #${n} attempted to reference a node #${t.node} but not found. Skipping the collider`),null;let i=t.shape,o=t.extensions?.[hp];if(this.useExtendedColliders&&o!=null){let t=o.specVersion;if(!em.has(t))console.warn(`VRMSpringBoneLoaderPlugin: Unknown ${hp} specVersion "${t}". Fallbacking to the ${e.EXTENSION_NAME} definition`);else{let e=o.shape;if(e.sphere)return this._importSphereCollider(r,{offset:new j().fromArray(e.sphere.offset??[0,0,0]),radius:e.sphere.radius??0,inside:e.sphere.inside??!1});if(e.capsule)return this._importCapsuleCollider(r,{offset:new j().fromArray(e.capsule.offset??[0,0,0]),radius:e.capsule.radius??0,tail:new j().fromArray(e.capsule.tail??[0,0,0]),inside:e.capsule.inside??!1});if(e.plane)return this._importPlaneCollider(r,{offset:new j().fromArray(e.plane.offset??[0,0,0]),normal:new j().fromArray(e.plane.normal??[0,0,1])})}}if(i.sphere)return this._importSphereCollider(r,{offset:new j().fromArray(i.sphere.offset??[0,0,0]),radius:i.sphere.radius??0,inside:!1});if(i.capsule)return this._importCapsuleCollider(r,{offset:new j().fromArray(i.capsule.offset??[0,0,0]),radius:i.capsule.radius??0,tail:new j().fromArray(i.capsule.tail??[0,0,0]),inside:!1});console.warn(`VRMSpringBoneLoaderPlugin: The collider #${n} has no valid shape. Skipping the collider`)}),l=o.colliderGroups?.map((e,t)=>({colliders:(e.colliders??[]).map(e=>c?.[e]??(console.warn(`VRMSpringBoneLoaderPlugin: The collider group #${t} attempted to reference a collider #${e} but not found. Skipping the collider`),null)).filter(e=>e!=null),name:e.name}));return(n=o.springs)==null||n.forEach((e,t)=>{let n=e.joints;if(n==null){console.warn(`VRMSpringBoneLoaderPlugin: The spring #${t} has no joints. Skipping the spring`);return}let r=e.colliderGroups?.map(e=>l?.[e]??(console.warn(`VRMSpringBoneLoaderPlugin: The spring #${t} attempted to reference a collider group #${e} but not found. Skipping the collider group`),null)).filter(e=>e!=null),o=e.center==null?void 0:a[e.center],s;n.forEach(e=>{if(s){let t=s.node,n=a[t],c=e.node,l=a[c],u={hitRadius:s.hitRadius,dragForce:s.dragForce,gravityPower:s.gravityPower,stiffness:s.stiffness,gravityDir:s.gravityDir==null?void 0:new j().fromArray(s.gravityDir)},d=this._importJoint(n,l,u,r);o&&(d.center=o);let f=this._tryImportLimitFromSchema(d,s);f&&(d.limit=f),i.addJoint(d)}s=e})}),i.setInitState(),i})}_v0Import(e){return lu(this,null,function*(){let t=e.parser.json;if(t.extensionsUsed?.indexOf(`VRM`)===-1)return null;let n=t.extensions?.VRM?.secondaryAnimation;if(!n)return null;let r=n?.boneGroups;if(!r)return null;let i=new mp,a=yield e.parser.getDependencies(`node`),o=n.colliderGroups?.map((e,t)=>{let n=a[e.node];return n==null?(console.warn(`VRMSpringBoneLoaderPlugin: The collider group #${t} attempted to reference a node #${e.node} but not found. Skipping the collider group`),null):{colliders:(e.colliders??[]).map((e,t)=>{let r=new j(0,0,0);return e.offset&&r.set(e.offset.x??0,e.offset.y??0,e.offset.z?-e.offset.z:0),this._importSphereCollider(n,{offset:r,radius:e.radius??0,inside:!1})})}});return r?.forEach((e,t)=>{let n=e.bones;n&&n.forEach(n=>{let r=a[n];if(r==null){console.warn(`VRMSpringBoneLoaderPlugin: The spring bone group #${t} attempted to reference a node #${n} but not found. Skipping the node`);return}let s=new j;e.gravityDir?s.set(e.gravityDir.x??0,e.gravityDir.y??0,e.gravityDir.z??0):s.set(0,-1,0);let c=e.center==null?void 0:a[e.center],l={hitRadius:e.hitRadius,dragForce:e.dragForce,gravityPower:e.gravityPower,stiffness:e.stiffiness,gravityDir:s},u=e.colliderGroups?.map(e=>o?.[e]??(console.warn(`VRMSpringBoneLoaderPlugin: The spring #${t} attempted to reference a collider group #${e} but not found. Skipping the collider group`),null)).filter(e=>e!=null);r.traverse(e=>{let t=e.children[0]??null,n=this._importJoint(e,t,l,u);c&&(n.center=c),i.addJoint(n)})})}),e.scene.updateMatrixWorld(),i.setInitState(),i})}_importJoint(e,t,n,r){let i=new up(e,t,n,r);if(this.jointHelperRoot){let e=new ld(i);this.jointHelperRoot.add(e),e.renderOrder=this.jointHelperRoot.renderOrder}return i}_importSphereCollider(e,t){let n=new ff(new ed(t));if(e.add(n),this.colliderHelperRoot){let e=new od(n);this.colliderHelperRoot.add(e),e.renderOrder=this.colliderHelperRoot.renderOrder}return n}_importCapsuleCollider(e,t){let n=new ff(new pu(t));if(e.add(n),this.colliderHelperRoot){let e=new od(n);this.colliderHelperRoot.add(e),e.renderOrder=this.colliderHelperRoot.renderOrder}return n}_importPlaneCollider(e,t){let n=new ff(new gu(t));if(e.add(n),this.colliderHelperRoot){let e=new od(n);this.colliderHelperRoot.add(e),e.renderOrder=this.colliderHelperRoot.renderOrder}return n}_importLimitCone(e,t){let n=new gd(t);if(this.limitHelperRoot){let t=new df(n,e);this.limitHelperRoot.add(t),t.renderOrder=this.limitHelperRoot.renderOrder}return n}_importLimitHinge(e,t){let n=new nf(t);if(this.limitHelperRoot){let t=new df(n,e);this.limitHelperRoot.add(t),t.renderOrder=this.limitHelperRoot.renderOrder}return n}_importLimitSpherical(e,t){let n=new sf(t);if(this.limitHelperRoot){let t=new df(n,e);this.limitHelperRoot.add(t),t.renderOrder=this.limitHelperRoot.renderOrder}return n}_tryImportLimitFromSchema(e,t){if(!this.useLimits)return;let n=t.extensions?.[gp];if(n!=null){let t=n.specVersion;if(!tm.has(t))console.warn(`VRMSpringBoneLoaderPlugin: Unknown ${gp} specVersion "${t}". Ignoring the limit`);else{t===`1.0-draft`&&console.warn(`VRMSpringBoneLoaderPlugin: Using a draft spec version of ${gp}: 1.0-draft. Some behaviors may be different. Consider updating the model file.`);let r=n.limit;if(r.cone)return this._importLimitCone(e,{angle:r.cone.angle,rotation:new z().fromArray(r.cone.rotation??[0,0,0,1])});if(r.hinge)return this._importLimitHinge(e,{angle:r.hinge.angle,rotation:new z().fromArray(r.hinge.rotation??[0,0,0,1])});if(r.spherical)return this._importLimitSpherical(e,{pitch:r.spherical.pitch,yaw:r.spherical.yaw,rotation:new z().fromArray(r.spherical.rotation??[0,0,0,1])});console.warn(`VRMSpringBoneLoaderPlugin: Unknown limit type. Ignoring the limit`)}}}};nm.EXTENSION_NAME=`VRMC_springBone`;var rm=nm,im=class{get name(){return`VRMLoaderPlugin`}constructor(e,t){this.parser=e;let n=t?.helperRoot,r=t?.autoUpdateHumanBones;this.expressionPlugin=t?.expressionPlugin??new cr(e),this.firstPersonPlugin=t?.firstPersonPlugin??new fr(e),this.humanoidPlugin=t?.humanoidPlugin??new pi(e,{helperRoot:n,autoUpdateHumanBones:r}),this.lookAtPlugin=t?.lookAtPlugin??new mo(e,{helperRoot:n}),this.metaPlugin=t?.metaPlugin??new _o(e),this.mtoonMaterialPlugin=t?.mtoonMaterialPlugin??new tc(e),this.materialsHDREmissiveMultiplierPlugin=t?.materialsHDREmissiveMultiplierPlugin??new ic(e),this.materialsV0CompatPlugin=t?.materialsV0CompatPlugin??new gc(e),this.springBonePlugin=t?.springBonePlugin??new rm(e,{colliderHelperRoot:n,jointHelperRoot:n}),this.nodeConstraintPlugin=t?.nodeConstraintPlugin??new cu(e,{helperRoot:n})}beforeRoot(){return sn(this,null,function*(){yield this.materialsV0CompatPlugin.beforeRoot(),yield this.mtoonMaterialPlugin.beforeRoot()})}loadMesh(e){return sn(this,null,function*(){return yield this.mtoonMaterialPlugin.loadMesh(e)})}getMaterialType(e){return this.mtoonMaterialPlugin.getMaterialType(e)??null}extendMaterialParams(e,t){return sn(this,null,function*(){yield this.materialsHDREmissiveMultiplierPlugin.extendMaterialParams(e,t),yield this.mtoonMaterialPlugin.extendMaterialParams(e,t)})}afterRoot(e){return sn(this,null,function*(){yield this.metaPlugin.afterRoot(e),yield this.humanoidPlugin.afterRoot(e),yield this.expressionPlugin.afterRoot(e),yield this.lookAtPlugin.afterRoot(e),yield this.firstPersonPlugin.afterRoot(e),yield this.springBonePlugin.afterRoot(e),yield this.nodeConstraintPlugin.afterRoot(e),yield this.mtoonMaterialPlugin.afterRoot(e);let t=e.userData.vrmMeta,n=e.userData.vrmHumanoid;if(t&&n){let r=new ts({scene:e.scene,expressionManager:e.userData.vrmExpressionManager,firstPerson:e.userData.vrmFirstPerson,humanoid:n,lookAt:e.userData.vrmLookAt,meta:t,materials:e.userData.vrmMToonMaterials,springBoneManager:e.userData.vrmSpringBoneManager,nodeConstraintManager:e.userData.vrmNodeConstraintManager});e.userData.vrm=r}})}};function am(e){let t=new Set;return e.traverse(e=>{if(!e.isMesh)return;let n=e;t.add(n)}),t}function om(e,t,n){if(t.size===1){let n=t.values().next().value;if(n.weight===1)return e[n.index]}let r=new Float32Array(e[0].count*3),i=0;if(n)i=1;else for(let e of t)i+=e.weight;for(let n of t){let t=e[n.index],a=n.weight/i;for(let e=0;e<t.count;e++)r[e*3+0]+=t.getX(e)*a,r[e*3+1]+=t.getY(e)*a,r[e*3+2]+=t.getZ(e)*a}return new D(r,3)}function sm(e,t,n){if(e.getComponent)return e.getComponent(t,n);{let r=e.array[t*e.itemSize+n];return e.normalized&&(r=P.denormalize(r,e.array)),r}}function cm(e,t,n,r){e.setComponent?e.setComponent(t,n,r):(e.normalized&&(r=P.normalize(r,e.array)),e.array[t*e.itemSize+n]=r)}function lm(e){let t=new Set;return e.traverse(e=>{if(!e.isSkinnedMesh)return;let n=e;t.add(n)}),t}function um(e,t){let n=new Set;for(let r=0;r<e.count;r++)for(let i=0;i<e.itemSize;i++){let a=sm(e,r,i);sm(t,r,i)!==0&&n.add(a)}return n}function dm(e,t){let n=new Map,r=e.skeleton,i=e.geometry,a=i.getAttribute(`skinIndex`),o=i.getAttribute(`skinWeight`),s=t.get(a)?.get(o);if(!s)throw Error(`Unreachable. attributeUsedIndexSetMap does not know the skin index attribute or the skin weight attribute.`);for(let e of s)n.set(r.bones[e],r.boneInverses[e]);return n}function fm(e,t){for(let[n,r]of e.entries()){let e=t.get(n);if(e!=null&&!mm(r,e))return!1}return!0}function pm(e,t,n){let r=new Map;for(let e of t)r.set(e,r.size);let i=new Map;for(let[e,t]of n.entries()){let n=r.get(t);i.set(n,e)}for(let t=0;t<e.count;t++)for(let n=0;n<e.itemSize;n++){let r=sm(e,t,n),a=i.get(r);cm(e,t,n,a)}e.needsUpdate=!0}function mm(e,t,n){if(n||=1e-4,e.elements.length!=t.elements.length)return!1;for(let r=0,i=e.elements.length;r<i;r++)if(Math.abs(e.elements[r]-t.elements[r])>n)return!1;return!0}var hm=class{constructor(){this._objectIndexMap=new Map,this._index=0}get(e){return this._objectIndexMap.get(e)}getOrCreate(e){let t=this._objectIndexMap.get(e);return t??(t=this._index,this._objectIndexMap.set(e,t),this._index++),t}};function gm(t){let n=new e;n.name=t.name,n.setIndex(t.index);for(let[e,r]of Object.entries(t.attributes))n.setAttribute(e,r);for(let[e,r]of Object.entries(t.morphAttributes)){let t=e;n.morphAttributes[t]=r.concat()}n.morphTargetsRelative=t.morphTargetsRelative,n.groups=[];for(let e of t.groups)n.addGroup(e.start,e.count,e.materialIndex);return n.boundingSphere=t.boundingSphere?.clone()??null,n.boundingBox=t.boundingBox?.clone()??null,n.drawRange.start=t.drawRange.start,n.drawRange.count=t.drawRange.count,n.userData=t.userData,n}function _m(e){if(Object.values(e).forEach(e=>{e!=null&&e.isTexture&&e.dispose()}),e.isShaderMaterial){let t=e.uniforms;t&&Object.values(t).forEach(e=>{let t=e.value;t!=null&&t.isTexture&&t.dispose()})}e.dispose()}function eh(e){let t=e.geometry;t&&t.dispose();let n=e.skeleton;n&&n.dispose();let r=e.material;r&&(Array.isArray(r)?r.forEach(e=>_m(e)):r&&_m(r))}function th(e,t){let n=e.position.count,r=Array(n),i=0,a=t.array;for(let e=0;e<a.length;e++){let t=a[e];r[t]||(r[t]=!0,i++)}return{isVertexUsed:r,vertexCount:n,verticesUsed:i}}function nh(e){let t=[],n=[],r=0;for(let i=0;i<e.length;i++)if(e[i]){let e=r++;t[i]=e,n[e]=i}return{originalIndexNewIndexMap:t,newIndexOriginalIndexMap:n}}function rh(e,t){t.name=e.name,t.morphTargetsRelative=e.morphTargetsRelative,e.groups.forEach(e=>{t.addGroup(e.start,e.count,e.materialIndex)}),t.boundingBox=e.boundingBox?.clone()??null,t.boundingSphere=e.boundingSphere?.clone()??null,t.setDrawRange(e.drawRange.start,e.drawRange.count),t.userData=e.userData}function ih(e,t,n){let r=t.array,i=new r.constructor(r.length);for(let e=0;e<r.length;e++){let t=r[e];i[e]=n[t]}e.setIndex(new D(i,t.itemSize,t.normalized))}function ah(e,t,n){let r=new e.constructor(t.length*n),i=!0;for(let a=0;a<t.length;a++){let o=t[a]*n,s=a*n;for(let t=0;t<n;t++){let n=e[o+t];r[s+t]=n,i&&=n===0}}return[r,i]}function oh(e){let t=new Map,n=[];for(let[r,i]of Object.entries(e))if(i.isInterleavedBufferAttribute){let e=i,n=e.data,a=t.get(n)??[];t.set(n,a),a.push([r,e])}else{let e=i;n.push([r,e])}return[t,n]}function sh(e,t,n){let[r,i]=oh(t);for(let[t,i]of r){let r=t.array,{stride:a}=t,[o,s]=ah(r,n,a),c=new de(o,a);c.setUsage(t.usage);for(let[t,n]of i){let{itemSize:r,offset:i,normalized:a}=n,o=new ot(c,r,i,a);e.setAttribute(t,o)}}for(let[t,r]of i){let i=r.array,{itemSize:a,normalized:o}=r,[s,c]=ah(i,n,a);e.setAttribute(t,new D(s,a,o))}}function ch(e){let t=new Map,n=[];for(let[r,i]of Object.entries(e)){let e=r;for(let r=0;r<i.length;r++){let a=i[r];if(a.isInterleavedBufferAttribute){let n=a,i=n.data,o=t.get(i)??[];t.set(i,o),o.push([e,r,n])}else{let t=a;n.push([e,r,t])}}}return[t,n]}function lh(e,t,n){let r=!0,[i,a]=ch(t),o={};for(let[e,t]of i){let i=e.array,{stride:a}=e,[s,c]=ah(i,n,a);r&&=c;let l=new de(s,a);l.setUsage(e.usage);for(let[e,n,r]of t){let{itemSize:t,offset:i,normalized:a}=r,s=new ot(l,t,i,a);o[e]??(o[e]=[]),o[e][n]=s}}for(let[e,t,i]of a){let a=i,s=a.array,{itemSize:c,normalized:l}=a,[u,d]=ah(s,n,c);r&&=d,o[e]??(o[e]=[]),o[e][t]=new D(u,c,l)}e.morphAttributes=r?{}:o}var uh=class{constructor(){}};uh.combineMorphs=function(e){let t=am(e.scene),n=new Map,r=e.expressionManager?.expressionMap;if(r!=null)for(let[e,t]of Object.entries(r)){let r=new Set;for(let i of t.binds)if(i instanceof nr){if(i.weight!==0)for(let t of i.primitives){let r=n.get(t);r??(r=new Map,n.set(t,r));let a=r.get(e);a??(a=new Set,r.set(e,a)),a.add(i)}r.add(i)}for(let e of r)t.deleteBind(e)}for(let e of t){let t=n.get(e);if(t==null)continue;let i=e.geometry.morphAttributes;e.geometry.morphAttributes={};let a=e.geometry.clone();e.geometry=a;let o=a.morphTargetsRelative,s=i.position!=null,c=i.normal!=null,l={},u={},d=[];if(s||c){s&&(l.position=[]),c&&(l.normal=[]);let n=0;for(let[a,f]of t)s&&(l.position[n]=om(i.position,f,o)),c&&(l.normal[n]=om(i.normal,f,o)),r?.[a].addBind(new nr({index:n,weight:1,primitives:[e]})),u[a]=n,d.push(0),n++}a.morphAttributes=l,e.morphTargetDictionary=u,e.morphTargetInfluences=d}},uh.combineSkeletons=function(e){let t=lm(e),n=new Set;for(let e of t)n.has(e.geometry)&&(e.geometry=gm(e.geometry)),n.add(e.geometry);let r=new Map;for(let e of n){let t=e.getAttribute(`skinIndex`),n=r.get(t)??new Map;r.set(t,n);let i=e.getAttribute(`skinWeight`),a=um(t,i);n.set(i,a)}let i=new Map;for(let e of t){let t=dm(e,r);i.set(e,t)}let a=[];for(let[e,t]of i){let n=!1;for(let r of a)if(fm(t,r.boneInverseMap)){n=!0,r.meshes.add(e);for(let[e,n]of t)r.boneInverseMap.set(e,n);break}n||a.push({boneInverseMap:t,meshes:new Set([e])})}let o=new Map,s=new hm,c=new hm,l=new hm;for(let e of a){let{boneInverseMap:t,meshes:n}=e,r=Array.from(t.keys()),i=Array.from(t.values()),a=new f(r,i),u=c.getOrCreate(a);for(let e of n){let t=e.geometry.getAttribute(`skinIndex`),n=s.getOrCreate(t),i=e.skeleton.bones,a=`${n};${u};${i.map(e=>l.getOrCreate(e)).join(`,`)}`,c=o.get(a);c??(c=t.clone(),pm(c,i,r),o.set(a,c)),e.geometry.setAttribute(`skinIndex`,c)}for(let e of n)e.bind(a,new k)}},uh.deepDispose=function(e){e.traverse(eh)},uh.removeUnnecessaryJoints=function(e,t){console.warn(`VRMUtils.removeUnnecessaryJoints: removeUnnecessaryJoints is deprecated. Use combineSkeletons instead. combineSkeletons contributes more to the performance improvement. This function will be removed in the next major version.`);let n=t?.experimentalSameBoneCounts??!1,r=[];e.traverse(e=>{e.type===`SkinnedMesh`&&r.push(e)});let i=new Map,a=0;for(let e of r){let t=e.geometry.getAttribute(`skinIndex`);if(i.has(t))continue;let n=new Map,r=new Map;for(let e=0;e<t.count;e++)for(let i=0;i<t.itemSize;i++){let a=sm(t,e,i),o=n.get(a);o??(o=n.size,n.set(a,o),r.set(o,a)),cm(t,e,i,o)}t.needsUpdate=!0,i.set(t,r),a=Math.max(a,n.size)}for(let e of r){let t=e.geometry.getAttribute(`skinIndex`),r=i.get(t),o=[],s=[],c=n?a:r.size;for(let t=0;t<c;t++){let n=r.get(t)??0;o.push(e.skeleton.bones[n]),s.push(e.skeleton.boneInverses[n])}let l=new f(o,s);e.bind(l,new k)}},uh.removeUnnecessaryVertices=function(t){let n=new Map;t.traverse(t=>{if(!t.isMesh)return;let r=t,i=r.geometry,a=i.index;if(a==null)return;let o=n.get(i);if(o!=null){r.geometry=o;return}let{isVertexUsed:s,vertexCount:c,verticesUsed:l}=th(i.attributes,a);if(l===c)return;let{originalIndexNewIndexMap:u,newIndexOriginalIndexMap:d}=nh(s),f=new e;rh(i,f),n.set(i,f),ih(f,a,u),sh(f,i.attributes,d),lh(f,i.morphAttributes,d),r.geometry=f}),Array.from(n.keys()).forEach(e=>{e.dispose()})},uh.rotateVRM0=function(e){e.meta?.metaVersion===`0`&&(e.scene.rotation.y=Math.PI)};var dh={offset:.1898,contact:[100,105,110,115,120,125],profiles:{ElbowFlex:[45,0,60],Elbow90:[90,28,103],Elbow110:[110,77,119],Elbow125:[125,100,125]}},{smoothstep:Z,clamp:fh}=P,ph=dh.offset+P.degToRad(dh.profiles.Elbow125[0]),mh=new z,hh=new j(1,0,0),gh={swing:1.303,lift:-.093,flex:.245};function _h(e,t){return Z(e,1.04,1.295)*(1-.94*Z(e,1.3,1.36))*(1-.76*Z(t,-.093,.115))*(1-Z(t,.28,.7))}function eg({swing:e,lift:t,turn:n,flex:r,up:i}){let a=r+Math.atan2(31,241)+Math.atan2(15,242),o=fh(n,-1.15,1.45)*Z(r,.18,.6),s=25*Math.cos(o)+31*Math.sin(o),c=31*Math.cos(o)-25*Math.sin(o),l=fh(t-Math.atan2(c,241),-.47,1.2),u=241*Math.cos(l)-c*Math.sin(l);return{swing:fh(e+Math.atan2(s,u)-.075,-1.3,1.36),lift:l,turn:o,flex:a,up:i}}function tg(e,t,n,r,i,a,o,s,c,l=0,u=0){let d=e(t+`UpperArm`),f=e(t+`LowerArm`),p=e(t+`Hand`),m=ph-.12,h=a<m?a:m+.12*Math.tanh((a-m)/.12),g=e(t+`Shoulder`),_=r+.075,v=Math.acos(Math.sin(_)*Math.cos(i)),y=.55*Z(v,.5,2.8),b=.32*i,x=(1.415-.75*Z(_,.7,1.4)-.72*Z(-_,.1,1.05)-.53*Z(i,.38,1.15)*Z(_,.05,1.1))*o*Z(h,.1,.68)+u,S=.185*(1-Z(v,.28,1.12))*(1-Z(Math.abs(x),.035,.44));g?.rotation.set(0,-n*b,n*(y-S-.075),`ZYX`),d.rotation.set(-x,-n*i,-n*_,`ZYX`),g&&d.quaternion.premultiply(mh.copy(g.quaternion).invert()),f.rotation.set(0,-n*h,n*.2*l,`ZYX`),p.rotation.set(-(1.18+s*.11),n*.154*(1-s),n*(c-.055)),p.quaternion.premultiply(mh.setFromAxisAngle(hh,x))}function ng(e,t){let n=[[`upperChest`,.218],[`chest`,.196],[`spine`,.194],[`hips`,.229]].map(([t,n])=>({joint:e(t),r:n,centre:new j})),r=[.18,.38,.61,.82].map(e=>({t:e,centre:new j,r:.179})),i=n.concat(r),a=[[0,.068,-.004,.124],[0,.002,.115,.09],[0,.005,.184,.062],[-.062,.184,-.018,.063],[.062,.184,-.018,.063],[-.076,.241,-.026,.043],[.076,.241,-.026,.043]].map(([e,t,n,r])=>({point:new j(e,t,n),centre:new j,r})),o=[`Thumb`,`Index`,`Middle`,`Ring`,`Little`],s=new j,c=new j,l=new j,u=new j,d=new j,f=new j,p=new j;function m(e,t,n,r,i,a){d.subVectors(n,e);let o=fh(d.dot(t)/t.lengthSq(),0,a);return(r-d.addScaledVector(t,-o).length())/(i+o*t.length())}function h(e,t){let n=1/0;for(let r of a)n=Math.min(n,e.distanceTo(r.centre)-r.r-t);return n}let g=[{},{}];function _(d,_,v,y,b,x,S,C,w,T=0,E){let D=g[_===1?0:1];D.aim=E,D.high=Z(-v,-.12,.26),T-=.205*Z(T,1.12,1.45)*Z(v,.69,1.13);let O=()=>{t(d,_,v,y,b,x,S,C,w,T),E?.()};v=Math.min(v,1.36-(.19*Z(-T,.17,.75)+.095*Z(T,.58,1.23))*(1-Z(y,.22,.55)));let ee=Z(T,.55,1.37)*Z(y,-.1,.62);v=Math.min(v,1.36-.39*ee),O(),e(d+`UpperLeg`).getWorldPosition(l),e(d+`LowerLeg`).getWorldPosition(f);for(let{centre:e,t}of r)e.lerpVectors(l,f,t);for(let{joint:e,centre:t}of n)e.getWorldPosition(t);for(let t=0;t<4;t++){e(d+`LowerArm`).getWorldPosition(l),e(d+`Hand`).getWorldPosition(f),u.subVectors(f,l),e(d+`MiddleDistal`).getWorldPosition(p).sub(f);let t=0;for(let{centre:e,r:n}of i)t=Math.max(t,m(l,u,e,n,.24,1),m(f,p,e,n,.48,1.18));if(t<.001)break;let n=Math.min(t,.14);v=Math.max(-1.3,v-n),T<0&&(T=Math.min(0,T+n)),O()}if(b<.55||v>.44)return;let k=e(`head`);k.updateWorldMatrix(!0,!1);for(let e of a)e.centre.copy(e.point).applyMatrix4(k.matrixWorld);for(let t=0;t<10;t++){e(d+`Hand`).getWorldPosition(f),e(d+`LowerArm`).getWorldPosition(l);let t=Math.min(h(f,.054),h(c.lerpVectors(l,f,.63),.055));for(let n of o)e(d+n+`Distal`).getWorldPosition(s),t=Math.min(t,h(s,.052),h(c.lerpVectors(f,s,.53),.066));if(t>=0)break;let n=e(d+`LowerArm`).rotation.y;b=Math.max(.25,Math.min(b,Math.abs(n))-Math.min(.3,.004-t/.29)),O()}}let v=g.map(()=>o.map(()=>new j)),y=new k;return _.separate=()=>{let t=Math.min(g[0].high,g[1].high);if(!t)return;let n=e(`upperChest`);n.updateWorldMatrix(!0,!1),y.copy(n.matrixWorld).invert();for(let n=0;n<7;n++){for(let t=0;t<2;t++){let n=t?`right`:`left`;for(let r=0;r<o.length;r++){let i=v[t][r];e(n+o[r]+`Distal`).getWorldPosition(i).applyMatrix4(y)}}let n=0;for(let e of v[0])for(let t of v[1]){let r=1-Z(Math.hypot(e.y-t.y,e.z-t.z),.045,.125);n=Math.max(n,r*(.078+t.x-e.x))}if(n<5e-4)break;for(let r=0;r<2;r++){let i=e((r?`right`:`left`)+`LowerArm`),a=i.rotation.y;i.rotation.y=Math.sign(a)*Math.max(0,Math.abs(a)-t*Math.min(.21,n/.62)),g[r].aim?.()}}},_}function rg(e,t){let n=d(e.channel),r=a,i=s.dFdy().cross(r),o=r.cross(s.dFdx()),c=i.mul(n.dFdx().x).add(o.mul(n.dFdy().x)),l=i.mul(n.dFdx().y).add(o.mul(n.dFdy().y)),u=c.dot(c).max(l.dot(l)).max(1e-20).inverseSqrt(),f=ge(e,n).xyz.mul(2).sub(1),p=c.mul(f.x.mul(t.x)).add(l.mul(f.y.mul(t.y)));return r.mul(f.z).add(p.mul(u)).normalize()}function ig(e,n,r){let i=new m({name:e.name,map:e.map,side:e.side,normalMap:e.normalMap,normalScale:e.normalScale,color:e.color,metalness:0,ior:1.52,roughness:.31,specularIntensity:1});if(e.normalMap&&(i.normalNode=rg(e.normalMap,e.normalScale)),r?(i.aoMap=e.aoMap,i.roughness=e.roughness):i.color.multiplyScalar(.85),!r&&e.name===`Bicolor`){i.map.repeat.y=0,i.map.offset.y=1-.5/i.map.image.height;let e=new Uint8Array(64);for(let t=0;t<e.length;t++){let n=t/(e.length-1);e[t]=Math.round(255*(.045+.955*n**1.7))}let t=new ct(e,1,e.length,_e);t.magFilter=t.minFilter=M,t.needsUpdate=!0,i.aoMap=t}if(e.name===`Bicolor`){let e=A,r=e.x.abs(),a=t(1.255,1.322,e.y).mul(t(1.377,1.46,e.y).oneMinus()),o=t(.115,.16,r).oneMinus().mul(t(.05,.105,e.z.mul(n)));i.roughnessNode=a.mul(o).mul(t(.009,.044,r)).oneMinus().mul(.105).add(.31)}else i.roughness=.43;return i}function ag(e,t=!1,n=!1){let r=new Map;function i(e){if(r.has(e))return r.get(e);let i=e.name===`Bicolor`||e.name===`Hood`?ig(e,t?-1:1,n):e;return r.set(e,i),i}e.traverse(e=>{e.isMesh&&(e.castShadow=e.receiveShadow=!0,e.material=Array.isArray(e.material)?e.material.map(i):i(e.material))});for(let[e,t]of r)t!==e&&e.dispose()}function og(e){let t=new C;for(let[e,n,r,i,a,s]of[[-1.9,1.45,2.45,1.8,2.65,5.1],[1.95,1.9,2.35,1.5,2.5,4.6],[-1.2,1.8,-1.9,.8,2.1,6],[-.2,1.5,-3,1.96,1.74,3.1],[0,3,-.5,3,1,2.2]]){let c=new o(new T(i,a),new gt({color:new H(s,s,s)}));c.position.set(e,n,r),c.lookAt(0,0,0),t.add(c)}let n=new p(e),r=n.fromScene(t,.04,.1,100,{size:128});n.dispose();for(let e of t.children)e.geometry.dispose(),e.material.dispose();return r}function sg(e,t){st.setLTC(rt.init()),e.toneMapping=7,e.toneMappingExposure=.985;let r=og(e);t.environment=r.texture,t.environmentIntensity=.33;let i=(e,r,i,a,o,s,c,l,u)=>{let d=new n(l,c,o,s);return d.name=e,d.position.set(r,i,a),d.lookAt(0,u,.14),t.add(d),d},a=i(`Key`,0,1.97,.765,.33,.237,21,0xffffff,1.34);i(`Fill`,-1.13,1.53,1.24,.85,1.22,1.6,0xf8f7ff,1.16),i(`Rim`,1.1,1.92,-.82,.45,1.54,3.9,0xf1f4ff,1.24);let o=new he(0xf4f4ff,.41);o.position.set(-.3,-1.05,2),t.add(o,new pt(0xfcfdff,0xfff6ef,1.6));let s=new x(0xffffff,0,3.5,Math.PI/3);s.name=`Key visibility`,s.position.copy(a.position),s.target.position.set(0,1.34,.14),s.castShadow=!0;let c=innerWidth<720?512:768;return s.shadow.mapSize.set(c,c),s.shadow.camera.coordinateSystem=e.coordinateSystem,s.shadow.camera.near=.1,s.shadow.bias=-65e-5,s.shadow.normalBias=.0022,s.shadow.radius=c/167,s.shadow.intensity=.72,e.shadowMap.enabled=!0,e.shadowMap.type=1,a.castShadow=!0,a.shadow=s.shadow,a.shadow.shadowNode=w(s),t.add(s.target),s.updateMatrixWorld(),()=>{s.dispose(),r.dispose()}}var cg=V(`color`,`color`),lg=V(`map`,`texture`),ug=V(`normalMap`,`texture`),dg=V(`normalScale`,`vec2`),fg=V(`emissive`,`color`),pg=V(`emissiveIntensity`,`float`),mg=V(`emissiveMap`,`texture`),hg=V(`shadeColorFactor`,`color`),gg=V(`shadeMultiplyTexture`,`texture`),_g=V(`shadingShiftFactor`,`float`),e_=V(`shadingShiftTexture`,`texture`),t_=V(`shadingShiftTextureScale`,`float`),n_=V(`shadingToonyFactor`,`float`),r_=V(`rimLightingMixFactor`,`float`),i_=V(`rimMultiplyTexture`,`texture`),a_=V(`matcapFactor`,`color`),o_=V(`matcapTexture`,`texture`),s_=V(`parametricRimColorFactor`,`color`),c_=V(`parametricRimLiftFactor`,`float`),l_=V(`parametricRimFresnelPowerFactor`,`float`),u_=V(`outlineWidthMultiplyTexture`,`texture`),d_=V(`outlineWidthFactor`,`float`),f_=V(`outlineColorFactor`,`color`),p_=V(`outlineLightingMixFactor`,`float`),m_=V(`uvAnimationMaskTexture`,`texture`),h_=V(`uvAnimationScrollXOffset`,`float`),g_=V(`uvAnimationScrollYOffset`,`float`),__=V(`uvAnimationRotationPhase`,`float`),e1=class extends v{constructor(e){super(`vec2`),this.hasMaskTexture=e}setup(){let e=tt(1);this.hasMaskTexture&&(e=O(m_).context({getUV:()=>d()}).r);let t=d(),n=__.mul(e),r=lt(n),i=et(n);t=t.sub(g(.5,.5)),t=t.mul(I(r,i,i.negate(),r)),t=t.add(g(.5,.5));let a=g(h_,g_).mul(e);return t=t.add(a)}},t1=S.normalView,n1=se(y,`vec3`,`ShadeColor`),r1=se(y,`float`,`ShadingShift`),i1=se(y,`float`,`ShadingToony`),a1=se(y,`float`,`RimLightingMix`),o1=se(y,`vec3`,`RimMultiply`),s1=se(y,`vec3`,`matcap`),c1=se(y,`vec3`,`ParametricRim`),l1=me(({a:e,b:t,t:n})=>{let r=n.sub(e),i=t.sub(e);return r.div(i).clamp()}),u1=me(({dotNL:e})=>{let t=tt(1).sub(i1),n=e.add(r1);return n=l1({a:t.negate(),b:t,t:n}),n=n.mul(1)}),d1=me(({shading:e,lightColor:t})=>{let n=fe(n1,ce.rgb,e);return t.mul(W({diffuseColor:n}))}),f1=class extends te{constructor(){super()}direct({lightDirection:e,lightColor:t,reflectedLight:n}){let r=u1({dotNL:t1.dot(e).clamp(-1,1)});n.directDiffuse.addAssign(d1({shading:r,lightColor:t})),n.directSpecular.addAssign(c1.add(s1).mul(o1).mul(fe(b(0),W({diffuseColor:t}),a1)))}indirect(e){this.indirectDiffuse(e),this.indirectSpecular(e)}indirectDiffuse(e){let{irradiance:t,reflectedLight:n}=e.context;n.indirectDiffuse.addAssign(t.mul(W({diffuseColor:ce.rgb})))}indirectSpecular(e){let{reflectedLight:t}=e.context;t.indirectSpecular.addAssign(c1.add(s1).mul(o1).mul(fe(b(1),b(0),a1)))}},p1={None:`none`,WorldCoordinates:`worldCoordinates`,ScreenCoordinates:`screenCoordinates`},m1=me(({parametricRimLift:e,parametricRimFresnelPower:t,parametricRimColor:n})=>{let r=en.normalize(),i=t1.dot(r.negate());return tt(1).sub(i).add(e).clamp().pow(t).mul(n)}),h1=class extends ne{customProgramCacheKey(){let e=super.customProgramCacheKey();return e+=`isOutline:${this.isOutline},`}get isMToonNodeMaterial(){return!0}constructor(e={}){super(),e.transparentWithZWrite&&(e.depthWrite=!0),delete e.transparentWithZWrite,delete e.giEqualizationFactor,delete e.v0CompatShade,delete e.debugMode,this.emissiveNode=null,this.lights=!0,this.color=new H(1,1,1),this.map=null,this.emissive=new H(0,0,0),this.emissiveIntensity=1,this.emissiveMap=null,this.normalMap=null,this.normalScale=new i(1,1),this.shadeColorFactor=new H(0,0,0),this.shadeMultiplyTexture=null,this.shadingShiftFactor=0,this.shadingShiftTexture=null,this.shadingShiftTextureScale=1,this.shadingToonyFactor=.9,this.rimLightingMixFactor=1,this.rimMultiplyTexture=null,this.matcapFactor=new H(1,1,1),this.matcapTexture=null,this.parametricRimColorFactor=new H(0,0,0),this.parametricRimLiftFactor=0,this.parametricRimFresnelPowerFactor=5,this.outlineWidthMode=p1.None,this.outlineWidthMultiplyTexture=null,this.outlineWidthFactor=0,this.outlineColorFactor=new H(0,0,0),this.outlineLightingMixFactor=1,this.uvAnimationScrollXSpeedFactor=0,this.uvAnimationScrollYSpeedFactor=0,this.uvAnimationRotationSpeedFactor=0,this.uvAnimationMaskTexture=null,this.shadeColorNode=null,this.shadingShiftNode=null,this.shadingToonyNode=null,this.rimLightingMixNode=null,this.rimMultiplyNode=null,this.matcapNode=null,this.parametricRimColorNode=null,this.parametricRimLiftNode=null,this.parametricRimFresnelPowerNode=null,this.uvAnimationScrollXOffset=0,this.uvAnimationScrollYOffset=0,this.uvAnimationRotationPhase=0,this.isOutline=!1,this._animatedUVNode=null,this.setValues(e)}setupLightingModel(){return new f1}setup(e){this._animatedUVNode=new e1((this.uvAnimationMaskTexture&&this.uvAnimationMaskTexture.isTexture===!0)??!1),super.setup(e)}setupDiffuseColor(e){let t=null;if(this.colorNode==null){if(t=O(cg.rgb,1),this.map&&this.map.isTexture===!0){let e=lg.context({getUV:()=>this._animatedUVNode});t=t.mul(e)}this.colorNode=t}this.vertexColors===!0&&e.geometry.hasAttribute(`color`)&&(console.warn(`MToonNodeMaterial: MToon ignores vertex colors. Consider using a model without vertex colors instead.`),this.vertexColors=!1),super.setupDiffuseColor(e),this.colorNode===t&&(this.colorNode=null)}setupVariants(){n1.assign(this._setupShadeColorNode()),r1.assign(this._setupShadingShiftNode()),i1.assign(this._setupShadingToonyNode()),a1.assign(this._setupRimLightingMixNode()),o1.assign(this._setupRimMultiplyNode()),s1.assign(this._setupMatcapNode()),c1.assign(this._setupParametricRimNode())}setupNormal(e){let t=this.normalNode;if(this.normalNode==null){if(this.normalNode=at,this.normalMap&&this.normalMap.isTexture===!0){let e=ug.context({getUV:()=>this._animatedUVNode});this.normalNode=ee(e,dg)}this.isOutline&&(this.normalNode=this.normalNode.negate())}let n=this.normalNode;return this.normalNode=t,n}setupLighting(e){let t=null;if(this.emissiveNode==null){if(t=fg.rgb.mul(pg),this.emissiveMap&&this.emissiveMap.isTexture===!0){let e=mg.context({getUV:()=>this._animatedUVNode});t=t.mul(e.rgb)}this.emissiveNode=t}let n=super.setupLighting(e);return this.emissiveNode===t&&(this.emissiveNode=null),n}setupOutput(e,t){return this.isOutline&&this.outlineWidthMode!==p1.None&&(t=O(fe(f_,t.xyz.mul(f_),p_),t.w)),super.setupOutput(e,t)}setupPosition(e){let t=this.positionNode;if(this.isOutline&&this.outlineWidthMode!==p1.None){this.positionNode??=l;let e=_t.normalize(),t=d_;if(this.outlineWidthMultiplyTexture&&this.outlineWidthMultiplyTexture.isTexture===!0){let e=u_.context({getUV:()=>this._animatedUVNode});t=t.mul(e.g)}let n=ft(oe.mul(e)),r=t.mul(n).mul(e);if(this.outlineWidthMode===p1.WorldCoordinates)this.positionNode=this.positionNode.add(r);else if(this.outlineWidthMode===p1.ScreenCoordinates){let e=it.element(1).y,t=mt.mul(l);this.positionNode=this.positionNode.add(r.div(e).mul(t.z.negate()))}this.positionNode??=l}let n=super.setupPosition(e);return n.z.add(n.w.mul(1e-6)),this.positionNode=t,n}copy(e){return this.color.copy(e.color),this.map=e.map??null,this.emissive.copy(e.emissive),this.emissiveIntensity=e.emissiveIntensity,this.emissiveMap=e.emissiveMap??null,this.normalMap=e.normalMap??null,this.normalScale.copy(e.normalScale),this.shadeColorFactor.copy(e.shadeColorFactor),this.shadeMultiplyTexture=e.shadeMultiplyTexture??null,this.shadingShiftFactor=e.shadingShiftFactor,this.shadingShiftTexture=e.shadingShiftTexture??null,this.shadingShiftTextureScale=e.shadingShiftTextureScale,this.shadingToonyFactor=e.shadingToonyFactor,this.rimLightingMixFactor=e.rimLightingMixFactor,this.rimMultiplyTexture=e.rimMultiplyTexture??null,this.matcapFactor.copy(e.matcapFactor),this.matcapTexture=e.matcapTexture??null,this.parametricRimColorFactor.copy(e.parametricRimColorFactor),this.parametricRimLiftFactor=e.parametricRimLiftFactor,this.parametricRimFresnelPowerFactor=e.parametricRimFresnelPowerFactor,this.outlineWidthMode=e.outlineWidthMode,this.outlineWidthMultiplyTexture=e.outlineWidthMultiplyTexture??null,this.outlineWidthFactor=e.outlineWidthFactor,this.outlineColorFactor.copy(e.outlineColorFactor),this.outlineLightingMixFactor=e.outlineLightingMixFactor,this.uvAnimationScrollXSpeedFactor=e.uvAnimationScrollXSpeedFactor,this.uvAnimationScrollYSpeedFactor=e.uvAnimationScrollYSpeedFactor,this.uvAnimationRotationSpeedFactor=e.uvAnimationRotationSpeedFactor,this.uvAnimationMaskTexture=e.uvAnimationMaskTexture??null,this.shadeColorNode=e.shadeColorNode??null,this.shadingShiftNode=e.shadingShiftNode??null,this.shadingToonyNode=e.shadingToonyNode??null,this.rimLightingMixNode=e.rimLightingMixNode??null,this.rimMultiplyNode=e.rimMultiplyNode??null,this.matcapNode=e.matcapNode??null,this.parametricRimColorNode=e.parametricRimColorNode??null,this.parametricRimLiftNode=e.parametricRimLiftNode??null,this.parametricRimFresnelPowerNode=e.parametricRimFresnelPowerNode??null,this.isOutline=e.isOutline??null,super.copy(e)}update(e){this.uvAnimationScrollXOffset+=e*this.uvAnimationScrollXSpeedFactor,this.uvAnimationScrollYOffset+=e*this.uvAnimationScrollYSpeedFactor,this.uvAnimationRotationPhase+=e*this.uvAnimationRotationSpeedFactor}_setupShadeColorNode(){if(this.shadeColorNode!=null)return this.shadeColorNode.rgb;let e=hg.rgb;if(this.shadeMultiplyTexture&&this.shadeMultiplyTexture.isTexture===!0){let t=gg.context({getUV:()=>this._animatedUVNode});e=e.mul(t.rgb)}return e}_setupShadingShiftNode(){if(this.shadingShiftNode!=null)return tt(this.shadingShiftNode);let e=_g;if(this.shadingShiftTexture&&this.shadingShiftTexture.isTexture===!0){let t=e_.context({getUV:()=>this._animatedUVNode});e=e.add(t.r.mul(t_))}return e}_setupShadingToonyNode(){return this.shadingToonyNode==null?n_:tt(this.shadingToonyNode)}_setupRimLightingMixNode(){return this.rimLightingMixNode==null?r_:tt(this.rimLightingMixNode)}_setupRimMultiplyNode(){return this.rimMultiplyNode==null?this.rimMultiplyTexture&&this.rimMultiplyTexture.isTexture===!0?i_.context({getUV:()=>this._animatedUVNode}).rgb:b(1):this.rimMultiplyNode.rgb}_setupMatcapNode(){return this.matcapNode==null?this.matcapTexture&&this.matcapTexture.isTexture===!0?o_.context({getUV:()=>ue.mul(1,-1).add(0,1)}).rgb.mul(a_.rgb):b(0):this.matcapNode.rgb}_setupParametricRimNode(){let e=this.parametricRimColorNode==null?s_.rgb:this.parametricRimColorNode.rgb;return m1({parametricRimLift:this.parametricRimLiftNode==null?c_:tt(this.parametricRimLiftNode),parametricRimFresnelPower:this.parametricRimFresnelPowerNode==null?l_:tt(this.parametricRimFresnelPowerNode),parametricRimColor:e})}},g1=[[12.58,-75,168.55],[-30.59,-73.9,-54.81],[-43.84,-73.92,180.66],[70.56,-73.92,176.93],[35.93,-74.52,-40.52],[32.24,-73.92,193.81],[9.38,-73.92,-59.26],[-55.22,-74.84,149.06],[77.28,-74.9,145.63],[-4.9,-73.92,194.65],[-43.31,-74.21,-36.55],[25.16,-74.65,-51.81],[-9.67,-73.92,-60.55],[-51.65,-74.67,168.86],[76.59,-74.67,165.28],[-38.61,-74.56,-46.53],[37.28,-73.92,192.82],[-4.64,-74.96,-58.12],[-18.84,-73.91,-59.23],[-3.49,-74.96,188.75],[-26.33,-74.95,-54.11],[36.57,-74.96,186.97],[73.95,-74.67,171.47],[17.86,-74.66,-55.62],[-48.07,-74.67,175.06],[.06,-74.67,-59.46],[31.19,-74.62,-46.77],[-33.44,-74.63,-51.67],[-14.21,-74.67,-58.96],[-22.84,-74.66,-57.01],[-8.43,-74.67,191.72],[33.75,-74.67,191.64],[-42.33,-74.67,179.66],[-54.26,-74.96,157.91],[38.73,-74.61,-31.97],[77.54,-74.96,154.5],[68.91,-74.67,175.99],[-40.01,-74.78,-42.24],[9.35,-74.67,-58.18],[27.94,-74.93,-48.08],[-3.28,-74.67,192.68],[-8.36,-73.92,193.78],[72.32,-74.96,170.21],[-26.76,-74.66,-55.55],[21.82,-73.91,-54.91],[71.6,-74.67,174.23],[33.31,-74.87,-42.51],[13.57,-74.96,-55.6],[-42.21,-74.38,-40.17]],_1={radius:[.48,.52,.67,.92],poses:{Lift:[.9,.02,.24,.62],Wave:[.63,.29,1.41,1.91],Side:[.03,-.12,0,.28],Curl:[.07,.06,1.36,1.76],Reach:[.21,1.16,.05,.38],Guard:[.2,1.1,1.08,1.59],Inward:[.32,.43,-1.07,1.45],High:[-1.05,.05,.06,.49],HighCurl:[-.84,.3,1.3,1.81]}},e0=Object.entries(dh.profiles),t0=dh.contact[1]-dh.contact[0],{clamp:n0,smoothstep:Q}=P,r0=[[`left`,1],[`right`,-1]],i0=new j(1,0,0);function a0(e,t,n){let r=Object.values(_1.poses),i=Object.keys(_1.poses).map(e=>t[n+`Sleeve`+e]);if(i.some(e=>e===void 0))return()=>{};let[a,o,s,c]=_1.radius,l=new Float32Array(i.length);return(t,n,u,d)=>{let f=1-Q(t,.98,1.265)*(1-Q(Math.abs(n),.12,.67)),p=0;for(let e=0;e<i.length;e++){let i=r[e],f=((t-i[0])/a)**2+((n-i[1])/o)**2+((u-i[2])/s)**2+((d-i[3])/c)**2;p+=l[e]=Math.exp(-.5*f)}for(let t=0;t<i.length;t++)e.morphTargetInfluences[i[t]]=f*l[t]/p}}function o0(e,t){let n=e?.morphTargetDictionary;if(n?.ThighContact===void 0)return()=>{};let r={left:a0(e,n,`left`),right:a0(e,n,`right`)},i=(t,r)=>{e.morphTargetInfluences[n[t]]=n0(r,0,1)},a=new z,o=new j,s=new U;function c(e,t,n){i(e,Math.max(0,n)),i(t,Math.max(0,-n))}return()=>{let e=0;for(let[l,u]of r0){let d=e=>t(l+e).quaternion;a.copy(d(`Shoulder`)).multiply(d(`UpperArm`)),o.copy(i0).applyQuaternion(a);let f=Math.atan2(-u*o.y,o.x)-.075,p=Math.asin(n0(u*o.z,-1,1)),m=-s.setFromQuaternion(a,`ZYX`).x,h=Q(f,1.24,1.303)*(1-Q(f,1.303,1.31));i(l+`ArmContact`,h*(1-Q(Math.abs(p+.093),0,.055))*(1-Q(Math.abs(m),0,.14))),n[l+`AxillaFold`]!==void 0&&i(l+`AxillaFold`,Q(m,.7,1.19)*Q(f,.5,.95)*Q(p,.06,.44)),i(l+`ArmRaise`,Q(u*s.setFromQuaternion(d(`UpperArm`),`ZYX`).z,.04,1.065));let g=-u*s.setFromQuaternion(d(`LowerArm`),`YZX`).y;if(r[l](f,p,m,g),n[l+`Elbow125`]!==void 0){let e=P.radToDeg(g-dh.offset);for(let[t,[,n,r]]of e0)i(l+t,Q(e,n,r));if(n[l+`ElbowPress125`]!==void 0){let t=Math.min(e,dh.contact.at(-1));for(let e of dh.contact)i(l+`ElbowPress`+e,1-Math.abs(t-e)/t0)}}else i(l+`ElbowFlex`,Q(g,.08,2.042));if(c(l+`WristFlex`,l+`WristExtend`,-u*s.setFromQuaternion(d(`Hand`),`ZYX`).z/.628),n[l+`IndexCurl`]!==void 0){for(let e of[`Index`,`Middle`,`Ring`,`Little`]){let t=d(e+`Intermediate`);i(l+e+`Curl`,-u*2*Math.atan2(t.z,t.w)/1.53)}let e=d(`ThumbMetacarpal`);i(l+`ThumbCurl`,-u*s.setFromQuaternion(e,`XYZ`).z/1.08)}let _=s.setFromQuaternion(d(`UpperLeg`),`YZX`),v=u*_.z,y=-_.x;e-=v,i(l+`HipFlex`,Q(y,0,1.309)),i(l+`HipOpen`,Q(v,0,.471));let b=d(`LowerLeg`),x=2*Math.atan2(b.x*Math.sign(b.w),Math.abs(b.w));i(l+`KneeFlex`,Q(x,0,1.937)),n[l+`KneePress`]!==void 0&&i(l+`KneePress`,Q(x,.24,1.43)*(1-Q(x,1.71,2.076)));let S=s.setFromQuaternion(d(`Foot`),`XZY`).x;c(l+`AnkleFlex`,l+`AnkleExtend`,-S/(S<0?.419:.559))}i(`ThighContact`,e/.14);let l=0,u=0;for(let e of[`spine`,`chest`,`upperChest`])s.setFromQuaternion(t(e).quaternion,`YXZ`),l+=s.x,u+=s.z;c(`WaistForward`,`WaistBack`,l/.39),c(`WaistLeft`,`WaistRight`,u/.4),c(`NeckForward`,`NeckBack`,s.setFromQuaternion(t(`neck`).quaternion,`YXZ`).x/.27)}}function s0(e,t=!0){let n=e(`hips`),r=r0.map(([t])=>e(t+`Foot`)),i=n.position.z,a=r.map(e=>e.getWorldPosition(new j)),o=(a[0].z+a[1].z)*.5,s=new j,c=new j,l=new z;function u(e,n){if(e.getWorldPosition(c),!t)return c.y;e.getWorldQuaternion(l);let r=s.set(0,1,0).applyQuaternion(l.invert()),i=1/0;for(let e of g1)i=Math.min(i,(n?-r.x:r.x)*e[0]+r.y*e[1]+r.z*e[2]);return c.y+.001*i}let d=Math.min(...r.map(u));return t=>{let s=Math.max(Math.abs(t[0].hip),Math.abs(t[1].hip)),c=.07-.036*Q(s,0,.074),l=n0(Math.max(t[0].open,t[1].open),-c,0);for(let[n,[r,i]]of r0.entries()){let{hip:a,knee:o,open:c,ankle:u}=t[n],d=l*(1-Q(s,.05,.48)),f=Math.max(0,c)+d,p=Math.min(.54,1.45*Math.max(0,f))*Q(o,.13,1.45)*Q(a,.15,.9);e(r+`UpperLeg`).rotation.set(-a,i*p,i*f,`YZX`),e(r+`LowerLeg`).rotation.x=o,e(r+`Foot`).rotation.set(u,0,-i*f,`XZY`)}n.position.z=i;let[f,p]=r.map((e,t)=>e.getWorldPosition(a[t])),m=1-Q(Math.abs(f.y-p.y),.018,.075),h=1-Q(Math.abs(f.z-p.z),.055,.17),g=Q(Math.min(t[0].knee,t[1].knee),0,.016);n.position.z+=(o-(f.z+p.z)*.5)*m*h*g,n.position.y+=d-Math.min(...r.map(u))}}var c0=P.clamp,$=e=>c0(e,0,1),l0=P.smoothstep,u0=(e,t)=>e*l0(Math.abs(e),t*.45,t*1.8);function d0(e,t,n){let r={aa:e,oh:0,ou:0,ee:0,ih:0,pucker:t*$(1-e/.46)};function i(t,n,i,a,o){r[t]=o*$(Math.min(e/i,(a-e)/(a-i))),r[n]=o*$(Math.min((e-i)/(a-i),(1-e)/(1-a))),r.aa-=o*(e-$((e-a)/(1-a)))}return i(`ou`,`oh`,.46,.86,t),i(`ih`,`ee`,.26,.53,n*(1-t)),r.aa=$(r.aa),r}function f0(e){let t=e%12,n=(e,n,r,i)=>{let a=e+n+r;return l0(t,e,e+n)-l0(t,a,a+i)},r=n(.67,.55,1.06,.61),i=n(4.22,.67,1.21,.72),a=n(8.2,.55,.6,.56),o=[1.84,4.35,7.65,7.98,10.77].reduce((e,t)=>e+n(t,.07,.043,.115),0),s=.45*n(.31,.12,.045,.17)+.28*n(.59,.09,.02,.12)+.59*n(.85,.14,.06,.2)+.35*n(1.27,.085,.12,.18)+.51*n(2.74,.15,.06,.16)+.3*n(3.05,.13,.02,.15)+.39*n(4.78,.12,.035,.13)+.55*n(5.07,.11,.04,.19)+.21*n(5.49,.1,.11,.16)+.35*n(8.74,.12,.06,.19)+.53*n(9.12,.18,.07,.16)+.25*n(9.57,.1,.15,.18);return{yaw:.41*r-.55*i+.32*a,roll:-.115*r+.07*i-.16*n(6.81,.45,.64,.5),pitch:.13*n(1.2,.16,.015,.28)-.09*i+.18*n(5.23,.23,.08,.34)+.05*a,gx:.56*n(.48,.1,.18,.57)-.25*n(1.99,.11,.13,.4)-.62*n(4.03,.09,.31,.51)+.38*n(6.02,.09,.17,.44)+.4*n(8.03,.08,.15,.58),gy:.18*i-.23*n(7.04,.15,.43,.32),left:o,right:o,jaw:s,round:.93*n(.8,.1,.13,.18)+.88*n(4.88,.2,.08,.24)+.72*n(8.62,.17,.18,.22),wide:.63*n(.22,.16,.17,.2)+.57*n(2.79,.23,.24,.3)+.62*n(9.33,.21,.34,.18),smile:.15+.45*r+.29*a,brow:.39*n(.3,.2,.35,.4)+.46*i,angry:0}}function p0(e,t,n){let r=(n,r=0)=>(e[n]??r)-(t[n]??r),i=e=>l0(r(e,.085),.046,.625),a=$((r(`wide`)-.035)*1.07),o=$((r(`jaw`,.018)-.012)*n);return{yaw:c0(u0(-r(`yaw`),.009),-.98,.98),pitch:c0(u0(r(`pitch`,.04),.009),-.49,.54),roll:c0(u0(-r(`roll`),.009),-.6,.6),left:i(`r`),right:i(`l`),gx:c0(u0(r(`gx`),.09),-1,1),gy:c0(u0(r(`gy`),.075),-1,1),jaw:o*l0(o,0,.055),round:$((r(`round`)-.034)*1.42),wide:$((r(`stretch`)-.025)*1.32+a*.34),smile:.85*a,brow:$((r(`brow`)-.04)*1.16),angry:$((r(`angry`,.15)-.035)*1.2)*.76}}function m0(){let e={},t={left:!1,right:!1};return(n,r,i,a,o,s)=>{let c=s?{...s}:n?p0(n,r,o):{},l=(t,n)=>{let r=e[t]??0,a=Number.isFinite(c[t])?c[t]:0,o=a+(r-a)*Math.exp(-i/n);return e[t]=Math.abs(a-o)<1e-4?a:o};for(let n of[`left`,`right`]){let r=e[n]??0;c[n]>.95&&(t[n]=!0),t[n]&&(c[n]=1);let o=l(n,c[n]>r?.011+.006*a:.029+.038*a);e[n]=Math.min(o,r+i/(.062+.012*a)),t[n]&&e[n]>.955&&(e[n]=1,t[n]=!1)}for(let t of[`yaw`,`pitch`,`roll`]){let r=l0(Math.abs((c[t]??0)-(e[t]??0)),.014,.13);l(t,!n&&!s?.14:.026+.05*a+(1-r)*(.018+.051*a))}for(let t of[`gx`,`gy`])Math.min(e.left,e.right)>.42&&(n||s)&&(c[t]=e[t]??0),l(t,.03+.054*a);l(`jaw`,.018+.04*a);for(let e of[`round`,`wide`])l(e,.025+.05*a);for(let e of[`smile`,`brow`,`angry`])l(e,.044+.088*a);let{left:u,right:d,gx:f,gy:p,jaw:m,round:h,wide:g,smile:_,brow:v,angry:y}=e,b=(1-Math.min(u,d))/Math.max(1,Math.hypot(f,p)),x={blinkLeft:u,blinkRight:d,lookLeft:$(f)*b,lookRight:$(-f)*b,lookUp:$(p)*b,lookDown:$(-p)*b,...d0(m,h,g*(1-.24*_)),happy:_,angry:y*(1-v),surprised:v*(1-.24*_)};return{...e,expressions:x}}}var h0=new z,g0=new z,_0=new z,ev=new U;function tv(e,t,n,r,i,a=0){h0.setFromEuler(ev.set(i,r,n,`YXZ`));let o=e(`chest`),s=e(`upperChest`),c=.32+(o?.38:0)+(s?.3:0);e(`spine`).quaternion.slerpQuaternions(_0,h0,.32/c),o?.quaternion.slerpQuaternions(_0,h0,.38/c),s?.quaternion.slerpQuaternions(_0,h0,.3/c),g0.setFromEuler(ev.set(t.pitch,t.yaw,t.roll,`YXZ`)),g0.premultiply(h0.invert()).slerp(_0,a);let l=g0.angleTo(_0);l>.94&&g0.slerp(_0,1-(.94+.21*Math.tanh((l-.94)/.21))/l);let u=e(`neck`)?.quaternion;u?(ev.setFromQuaternion(g0,`YXZ`),ev.x=.29*Math.tanh(.44*ev.x/.29),ev.y*=.33,ev.z*=.36,u.setFromEuler(ev),e(`head`).quaternion.copy(u).invert().multiply(g0)):e(`head`).quaternion.copy(g0)}function nv(e){let t=[];return e.traverse(e=>{let n=e.morphTargetDictionary;if(!n)return;let r=[`jaw25`,`jaw50`,`jaw75`,`open`].map(e=>n[e]);r.every(Number.isInteger)&&t.push({indices:r,values:e.morphTargetInfluences})}),()=>{for(let{indices:e,values:n}of t){let t=0;for(let r=0;r<4;r++)t+=(r+1)*n[e[r]];t=c0(t,0,4);for(let r=0;r<4;r++)n[e[r]]=Math.max(0,1-Math.abs(t-r-1))}}}var rv=Object.values(ui);function iv(e){let t=new DataView(e);if(t.byteLength<28||t.getUint32(0)!==0x676c5446||t.getUint32(4,!0)!==2||t.getUint32(8,!0)!==t.byteLength||t.getUint32(16)!==0x4a534f4e)throw Error(`Invalid GLB`);let n=t.getUint32(12,!0);if(n>e.byteLength-20)throw Error(`Invalid header length`);let r=JSON.parse(new TextDecoder().decode(new Uint8Array(e,20,n))),{VRM:i,VRMC_vrm:a}=r.extensions||{},o=a?.humanoid?.humanBones??i?.humanoid?.humanBones,s=Array.isArray(o)?Object.fromEntries(o.map(e=>[e.bone,e])):o;if(!s||!rv.every(e=>r.nodes?.[s[e]?.node]))throw Error(`Incomplete VRM humanoid`);for(let e of[...r.buffers||[],...r.images||[]])if(e.uri&&!/^data:/i.test(e.uri))throw Error(`External asset`);return a?`1.0`:`0.x`}function av(e){let t=e.expressionManager,n=e.lookAt,r=e=>!!t?.getExpression(e),i=(e,n)=>t?.setValue(e,n),a=n?.applier instanceof co,o=r(`blink`)&&!(r(`blinkLeft`)&&r(`blinkRight`));return n&&(n.autoUpdate=!1,n.update(0)),e=>{for(let[t,n]of Object.entries(e))o&&t.startsWith(`blink`)||a&&t.startsWith(`look`)||i(t,n);if(o&&i(`blink`,(e.blinkLeft+e.blinkRight)*.5),a&&(n.yaw=30*(e.lookLeft-e.lookRight),n.pitch=20*(e.lookDown-e.lookUp)),r(`aa`)){let t=0;for(let[n,i]of[[`ih`,.26],[`ou`,.46],[`ee`,.53],[`oh`,.86]])r(n)||(t+=e[n]*i);t&&i(`aa`,e.aa+t)}}}function ov(e,t){let n=t(`head`).getWorldPosition(new j),r=Math.min(...[`leftFoot`,`rightFoot`].map(e=>t(e).getWorldPosition(new j).y)),i=n.y-r;if(!(i>0&&Number.isFinite(i)))throw Error(`Invalid humanoid scale`);let a=new ae().setFromObject(e.scene,!0),o=Math.min(n.y+i*.65,Math.max(n.y+i*.11,a.max.y)),s=Math.max(r-i*.22,Math.min(r,a.min.y)),c=o-s,l=[`leftUpperArm`,`rightUpperArm`].map(e=>t(e).getWorldPosition(new j));return{head:n,top:o,bottom:s,height:c,centre:l[0].lerp(l[1],.5)}}function sv(e,t){let n=e.expressionManager,r=t.morphTargetDictionary,i=Object.entries(r).filter(([e])=>e!==`ArmContours`),a=i.every(([e])=>n?.getExpression(`s18_`+e)),o=t.morphTargetInfluences.slice();return{morphTargetDictionary:r,morphTargetInfluences:o,apply(e){for(let[r,s]of i){let i=e?o[s]:0;a?n.setValue(`s18_`+r,i):t.morphTargetInfluences[s]=i}}}}function cv(e,t){let n=t===`0.x`;uh.rotateVRM0(e),e.scene.updateMatrixWorld(!0);let r=t=>e.humanoid.getNormalizedBoneNode(t);if(!rv.every(r))throw Error(`Missing required bone`);let i=e.scene.getObjectByName(`Suit`),a=(e.meta.name??e.meta.title)===`S18 Husky • Live`&&i?.morphTargetDictionary?.leftAxilla!==void 0&&[`chest`,`upperChest`,`neck`,...[`left`,`right`].flatMap(e=>[`Shoulder`,`ThumbMetacarpal`,`ThumbDistal`,...[`Index`,`Middle`,`Ring`,`Little`].flatMap(e=>[e+`Intermediate`,e+`Distal`])].map(t=>e+t))].every(r),o=a?sv(e,i):null;a&&ag(e.scene,n,!!i.material?.aoMap),e.scene.traverse(e=>{e.isSkinnedMesh&&(e.frustumCulled=!1,!a&&e.geometry.hasAttribute(`tangent`)&&e.geometry.deleteAttribute(`tangent`)),e.isMesh&&!e.material?.isMToonMaterial&&(e.castShadow=e.receiveShadow=!0)});let s=a?null:ov(e,r),c=av(e),l=(t,n)=>e.expressionManager?.setValue(t,n),u=o0(o,r),d=a?nv(e.scene):null,f=s0(r,!!a),p=(e,t,n,i,...a)=>{tg(r,e,t,n,i,...a);let s=o?.morphTargetDictionary[e+`Axilla`];s!==void 0&&(o.morphTargetInfluences[s]=_h(n,i))},m={vrm:e,version:t,bone:r,expr:l,setArm:p,setLegs:f,fitArm:a?ng(r,p):(e,t,n,r,i,a,o,s,c,l,u)=>{p(e,t,n,r,i,a,o,s,c,l),u?.()},driveFace:c,frame:s,name:e.meta.name||e.meta.title||`VRM`,canCorrect:!!a,enhanced:!!a,trackedArm:a?eg:e=>({...e,swing:e.swing-.075}),reset(){e.humanoid.resetNormalizedPose(),e.expressionManager?.resetValues(),o&&o.morphTargetInfluences.fill(0)},update(t){if(m.enhanced&&u(),o?.apply(m.enhanced),n)for(let{node:t}of Object.values(e.humanoid.normalizedHumanBones))t.quaternion.x*=-1,t.quaternion.z*=-1;e.update(t),m.enhanced&&d()},dispose(){e.scene.removeFromParent(),uh.deepDispose(e.scene)}};return m}async function lv(e){let t=iv(e),n=new ht;n.setURLModifier(e=>{if(!/^(blob:|data:)/i.test(e))throw Error(`Expected an embedded VRM asset`);return e});let r=new ut(n);r.register(e=>new im(e,{mtoonMaterialPlugin:new tc(e,{materialType:h1})}));let i=await r.parseAsync(e,``);try{return cv(i.userData.vrm,t)}catch(e){throw uh.deepDispose(i.scene),e}}function uv(e,t,n,r){let i=t(`panel`),a=t(`prefs`),o=t(`measures`),s=matchMedia(`(min-width:761px) and (min-height:531px)`),c=t(`signals`);function l(e){i.hidden=!e,a.setAttribute(`aria-expanded`,String(e))}function u(e){o.hidden=!e,c.setAttribute(`aria-expanded`,String(e))}function d(){l(s.matches),u(s.matches)}d(),s.addEventListener(`change`,d,{signal:r}),c.onclick=()=>u(o.hidden),a.onclick=()=>l(i.hidden),t(`panelClose`).onclick=()=>{l(!1),a.focus({preventScroll:!0})};let f=t(`grip`),p;f.onpointerdown=e=>{f.setPointerCapture(e.pointerId),p=e.clientY},f.onpointerup=e=>{e.clientY-p>38&&l(!1)};let m=Array.from(e.querySelectorAll(`[role="tab"]`));function h(n){for(let e of m){let r=e===n;e.tabIndex=r?0:-1,e.setAttribute(`aria-selected`,String(r)),t(e.getAttribute(`aria-controls`)).hidden=!r}e.querySelector(`.pages`).scrollTop=0}m.forEach((e,t)=>{e.onclick=()=>h(e),e.onkeydown=e=>{let n={ArrowLeft:t-1,ArrowRight:t+1,Home:0,End:m.length-1}[e.key];if(n===void 0)return;e.preventDefault();let r=m[(n+m.length)%m.length];h(r),r.focus()}});function g(e){let n=e.valueAsNumber;e.style.setProperty(`--level`,100*(n-e.min)/(e.max-e.min)+`%`);let r=e.id===`gain`?Number(n.toFixed(2))+`×`:e.id===`ease`?Math.round(n*100)+`%`:n+`°`;t(e.id+`Value`).value=r,e.setAttribute(`aria-valuetext`,r)}for(let t of e.querySelectorAll(`input[type=range]`))g(t),t.oninput=()=>g(t);t(`defaults`).onclick=()=>{for(let e of[`gain`,`ease`]){let n=t(e);n.value=n.defaultValue,g(n)}};function _(n){e.classList.toggle(`hide`,n),e.getRootNode().host?.toggleAttribute(`data-clean`,n),n||t(`clean`).focus({preventScroll:!0})}t(`clean`).onclick=()=>_(!0),t(`back`).onclick=()=>_(!1),document.addEventListener(`keydown`,n=>{n.key!==`Escape`||n.defaultPrevented||(e.classList.contains(`hide`)?(n.preventDefault(),_(!1)):!i.hidden&&!s.matches&&(n.preventDefault(),t(`panelClose`).click()))},{signal:r});let v=-1/0,y;return n.addEventListener(`pointerdown`,e=>{y=e.isPrimary?e:null},{signal:r}),n.addEventListener(`pointerup`,t=>{let n=y;y=null,n?.pointerId!==t.pointerId||Math.hypot(t.clientX-n.clientX,t.clientY-n.clientY)>8||(e.classList.contains(`hide`)?(t.timeStamp-v<330&&_(!1),v=t.timeStamp):!s.matches&&!i.hidden&&l(!1))},{signal:r}),{settings:l}}var{clamp:dv,smoothstep:fv}=P;function pv(e,t){let n,r,i=0;return(a,o,s)=>{if(!Number.isFinite(a))return n??0;(n===void 0||o>1.2)&&(n=r=a,i=0);let c=a-n,l=Math.sign(r-n)===Math.sign(c)&&Math.abs(r-n)>.5*t,u=Math.abs(c)>1.65*t&&!l?.35*t:Math.abs(r-n)+t;r=a;let d=dv(c,-u,u);i=Math.max(i*Math.exp(-o/.45),fv(Math.abs(d),e,t));let f=i,p=(.22+.78*s)/(.24-.202*f),m=Math.sign(d)*Math.max(0,Math.abs(d)-e*(1-f));return n+=m*(1-Math.exp(-o*p))}}function mv(){let e=pv(.013,.1),t=pv(.008,.065),n=pv(.015,.085),r=[0,1].map(()=>({hip:pv(.018,.17),knee:pv(.02,.18),open:pv(.012,.12),foot:pv(.018,.14)})),i=-1/0,a=-1/0,o=-1/0,s=null;return(c,l,u=0)=>{let d=Math.max(.001,(l-i)/1e3);i=l;let f=fv(c.confidence,.48,.93);c.hip&&(a=l);let p=c.hip?c.pitch:l-a<550?void 0:u;if(c.legs.every(Boolean)){let e=(l-o)/1e3;s=c.legs.map((t,n)=>Object.fromEntries(Object.entries(r[n]).map(([n,r])=>[n,r(t[n],e,f)]))),o=l}else l-o>330&&(s=null);return{...c,legs:s,yaw:e(c.yaw,d,f),lean:t(c.lean,d,f),pitch:n(p,d,c.hip?fv(c.pelvis,.48,.9):.13)}}}function hv({anchors:e,aspect:t},n,r){let i=e.find(e=>e.id===11),a=e.find(e=>e.id===12);if(!i||!a||Math.min(i.score,a.score)<.68||!(t>0))return null;let o=Math.hypot(i.x-a.x,i.y-a.y,i.z-a.z);if(o<.18||o>.68||Math.hypot((i.u-a.u)*t,i.v-a.v)<.055)return null;let s=n/o,c=Math.tan(r*Math.PI/360)/Math.max(1,t),l=e.map(e=>{let n=e===i||e===a,r=n?1:e.id===23||e.id===24?.42:.12,o=(2*e.u-1)*c*t,l=(2*e.v-1)*c,u=s*(e.x-(i.x+a.x)/2),d=s*(e.y-(i.y+a.y)/2),f=s*(e.z-(i.z+a.z)/2);return{u:o,v:l,z:f,a:u-o*f,b:d-l*f,weight:r*e.score**2,shoulder:n}}),u,d,f;for(let e=0;e<3;e++){let t=0,n=0,r=0,i=0,a=0,o=0,s=0;for(let c of l){if(!e&&!c.shoulder)continue;let{u:l,v:p,a:m,b:h}=c,g=e?Math.hypot(l*f-u-m,p*f-d-h):0,_=c.weight/(1+(g/.048)**2);t+=_,n+=_*l,r+=_*p,i+=_*m,a+=_*h,o+=_*(l*l+p*p),s+=_*(l*m+p*h)}let c=o-(n*n+r*r)/t;if(!(c>1e-6)||!((f=(s-(n*i+r*a)/t)/c)>.36&&f<10))return null;u=(n*f-i)/t,d=(r*f-a)/t}return Number.isFinite(u+d+f)?{x:u,y:d,depth:f,half:c,aspect:t}:null}function gv(e,t,n){let r=new j,i=new j,a=new j,o=new z,s=new U,c=()=>{n(`leftUpperArm`).getWorldPosition(r),n(`rightUpperArm`).getWorldPosition(i)};c();let l=r.distanceTo(i),u=e.fov,d,f,p,m;return{sample:function(e,t,n,r=!1){let i=hv(e,l,n);if(!i)return!1;(r||!d||d.aspect!==i.aspect||d.half!==i.half)&&(p=[pv(.004,.045),pv(.004,.045),pv(.018,.105)],f=-1/0,m=void 0);let a=Math.max(.001,(t-f)/1e3);f=t;let o=[i.x/i.depth,i.y/i.depth,Math.log(i.depth)],[s,c,u]=p.map((t,n)=>t(o[n],a,e.confidence));return d={...i,u:s,v:c,d:u},!0},draw:function(n,l){if(!d)return!1;t.enabled=!1;let u=Math.atan(d.half*Math.max(1,d.aspect/e.aspect))*360/Math.PI;Math.abs(e.fov-u)>.001&&(e.fov=u,e.updateProjectionMatrix());let f=Math.atan((1-2*(l.eyeY??.5))*d.half),p=l.levelGaze?dv(f,-.46,.46):l.sp??0;o.setFromEuler(s.set(p,l.sy??0,l.sl??0,`YXZ`)).invert(),m??={...d};let h=1-Math.exp(-n/.105);for(let e of[`u`,`v`,`d`])m[e]+=h*(d[e]-m[e]);c();let g=r.lerp(i,.5);return a.set(m.u,m.v,1).multiplyScalar(Math.exp(m.d)),e.quaternion.copy(o),e.position.copy(g).add(a.applyQuaternion(o)),!0},clear:function(){d=m=void 0,t.enabled=!0,e.fov=u,e.updateProjectionMatrix()}}}var _v=(e,t=0,n=1)=>Math.max(t,Math.min(n,e));function ey(e,t,n,r,i){if(!t||i<=0)return e;let a={...e},o=0,s=0,c=0;for(let l of[`l`,`r`]){let u=t[l],d=n?.[l];if(!u.quality)continue;let f=d?.quality>.4?_v(d.open,.1,.42):.22,p=_v((.86-u.open/f)/.73),m=(r[l]??.085)+.91*p,h=m<e[l]?.23:.68;if(a[l]=_v(e[l]+(m-e[l])*i*u.quality*h),d?.irisQuality>.35&&u.irisQuality>.35){let e=u.quality*u.irisQuality*_v(1-1.6*a[l]);o+=e,s+=e*(u.gx-d.gx),c+=e*(u.gy-d.gy)}}if(o>.1){let t=.45*i*_v(o);a.gx=e.gx+t*(_v((r.gx??0)-6.2*s/o,-1,1)-e.gx),a.gy=e.gy+t*(_v((r.gy??0)-10*c/o,-1,1)-e.gy)}let l=i*t.mouth,u=n?.mouth>.4?n.aperture:.014,d=_v((r.jaw??.018)+(t.aperture-u)*1.78);if(a.jaw=e.jaw+l*.62*(d-e.jaw),n?.mouth>.4&&Math.abs(e.yaw-(r.yaw??0))<.32){let i=t.width/n.width-1,o=_v((r.stretch??0)+i*3.5),s=_v((r.round??0)-i*3.2);a.stretch=e.stretch+l*.48*(o-e.stretch),a.round=e.round+l*.38*(s-e.round)}return a}function ty(e,t,n,r){let i=t(`faceModel`),a=t(`faceStatus`),o=e=>{a.textContent!==e&&(a.textContent=e)},s=!1,c,l,u,d,f,p,m,h,g,_;function v(t){s?e.dataset.faceModel=t:delete e.dataset.faceModel}function y(){clearTimeout(f),c?.abort(),l?.terminate(),c=l=null,d=u=!1,p=m=null,g=_=0,h=-1,v(`mediapipe`),t(`glrInfo`).hidden=i.value!==`glr`,o(i.value===`glr`?`开启摄像头后加载`:`478 个关键点`)}function b(){i.value=`mediapipe`,y(),o(`GLR 延迟过高 · 已恢复 MediaPipe`),r(`面部追踪延迟过高，已恢复原版。可关闭手部跟踪后重试`,3800)}function x(e){console.warn(`GLR-Small unavailable`,e),i.value=`mediapipe`,y(),o(`已恢复 MediaPipe · 请检查网络或 WebGPU 支持`),r(`GLR-Small 不可用，已恢复 MediaPipe`,3200)}function S(e){clearTimeout(f),f=setTimeout(()=>x(Error(`GLR timeout`)),e)}async function C(){if(y(),!s||i.value!==`glr`)return;c=new AbortController;let{signal:e}=c;o(`正在加载 GLR-Small · 原版跟踪中`),S(19e4);try{let{glr:t}=await n(e,`glr`);if(e.aborted)return;let i=URL.createObjectURL(new Blob([t],{type:`text/javascript`}));e.addEventListener(`abort`,()=>URL.revokeObjectURL(i),{once:!0}),l=new Worker(i,{name:`GLR-Small`}),l.onerror=t=>{e.aborted||x(t.message)},l.onmessage=({data:t})=>{if(e.aborted)return;if(t.error){x(t.error);return}if(t.status){S(19e4),o(t.status+` · 原版跟踪中`);return}if(clearTimeout(f),t.ready){u=!0,o(`WebGPU 已就绪 · 请正对镜头`);return}d=!1;let n=performance.now();if(!t.sample||t.time<=h){p=null,v(`mediapipe`),o(`暂用原版 · 请正对镜头`);return}if(n-t.time>=260){p=null,v(`mediapipe`),o(`GLR 延迟较高 · 暂用原版`),++_>=4&&b();return}_=0,p=t;let i=g?Math.round(1e3/(n-g)):0;g||r(`GLR-Small 已启用 · 请睁眼、闭嘴后校准`,3200),g=n,v(`glr`),o(`729 点 · WebGPU`+(i?` · 增强 `+i+` fps`:``)+(m?``:` · 请校准`))},l.postMessage({init:!0})}catch(t){e.aborted||x(t)}}return i.onchange=C,y(),{start(){s=!0,C()},stop(){s=!1,y()},get needsFrame(){return u&&!d},sample({f:e,time:t,crop:n,cropError:r}){if(!u)n?.close();else if(r)x(r);else if(e||(h=t,p=null,v(`mediapipe`),o(`等待面部入镜`)),!e||!n||d)n?.close();else{d=!0,!g&&!_&&o(`正在识别第一帧 · 原版跟踪中`),S(6e4);try{l.postMessage({crop:n,time:t},[n])}catch(e){n.close(),x(e)}}},calibrate(e){m=p&&e-p.time<260?p.sample:null},refine(e,t,n){if(!e||!p)return e;let r=Math.min(1,(260-(n-p.time))/150);return r<=0?(p=null,o(`等待新一帧 · 暂用原版`),v(`mediapipe`),e):ey(e,p.sample,m,t,r)}}}function ny(e,t,n,r,i,a){let o=t(`bodyModel`),s=t(`bodyStatus`),c=!1,l,u,d,f,p,m,h=0,g=0,_=0,v=()=>o.value===`hmr`?`开启摄像头后加载`:`33 个关键点`,y=e=>{s.textContent!==e&&(s.textContent=e)};function b(t){e.dataset.bodyModel!==t&&(t?e.dataset.bodyModel=t:delete e.dataset.bodyModel,i())}function x(){clearTimeout(m),l?.abort(),u?.terminate(),u=l=null,d=f=p=!1,h=g=0,b(c?`lite`:null),t(`hmrInfo`).hidden=o.value!==`hmr`,y(v())}function S(e){console.warn(`InstantHMR unavailable`,e),o.value=`lite`,x(),a(`InstantHMR 加载或推理失败，已恢复原版`,3800),y(`已用原版 · 检查网络与 WebGPU 后可重试`)}function C(){clearTimeout(m),m=setTimeout(()=>S(Error(`InstantHMR timeout`)),19e4)}async function w(){if(x(),!c||o.value!==`hmr`)return;l=new AbortController;let{signal:e}=l;y(`正在加载 InstantHMR · 原版继续跟踪`),C();try{let{hmr:t}=await n(e,`hmr`);if(e.aborted)return;let i=URL.createObjectURL(new Blob([t],{type:`text/javascript`}));e.addEventListener(`abort`,()=>URL.revokeObjectURL(i),{once:!0}),u=new Worker(i,{type:`module`,name:`InstantHMR`}),u.onerror=t=>{e.aborted||S(t.message)},u.onmessage=({data:t})=>{if(e.aborted)return;if(t.error){S(t.error);return}if(t.status){C(),y(t.status+` · 原版跟踪中`);return}if(clearTimeout(m),t.ready){d=t.ready,y(`WebGPU 已就绪 · 请露出双肩`);return}f=!1;let n=performance.now();if(!t.b){++g>=3&&(p=!1,b(`lite`),y(`暂用原版 · 请正对镜头并露出双肩`));return}g=0,p||(b(`hmr`),p=!0,a(`InstantHMR 已启用 · 请正视镜头重新校准`,3e3));let i=h?Math.round(1e3/(n-h)):0;h=n,y(`70 点 · WebGPU `+d+(i?` · 身体 `+i+` fps`:``)),r(t.b,t.time,n)},u.postMessage({init:!0})}catch(t){e.aborted||S(t)}}function T({frame:e,points:n,time:r}){if(e){if(!d||f)e.close();else{f=!0,_=performance.now(),p||y(`正在拟合身体 · 原版跟踪中`),C();try{u.postMessage({frame:e,points:n,time:r,lens:+t(`lens`).value},[e])}catch(t){e.close(),S(t)}}}}return o.onchange=()=>(c&&a(o.value===`lite`?`已切回 Pose Lite · 原版跟踪`:`正在准备 InstantHMR · 原版继续跟踪`,2e3),w()),y(v()),{start(){c=!0,w()},stop(){c=!1,x()},get needsFrame(){return!!d&&!f},get active(){return p},frameInterval(e){if(!f)return 0;let t=e-_;return t<150?0:(t>2e3&&y(`设备较慢 · 可切回 Pose Lite`),Math.min(1800,t*.15))},get pending(){return f},sample(e,t){T(e),p&&e.b!==null||r(e.b,e.time,t)}}}var{clamp:ry,lerp:iy,smoothstep:ay}=P,oy=()=>new j,sy=[`Index`,`Middle`,`Ring`,`Little`],cy=[`Proximal`,`Intermediate`,`Distal`],ly=[`Metacarpal`,`Proximal`,`Distal`],uy=[new j(1,-.1,.27).normalize(),new j(1,.1,-.27).normalize()],dy=[`left`,`right`];function fy(e,t={},n={},r=1){let i=e=>e?.length===21&&e.every(e=>Number.isFinite(e.x+e.y+e.z)),a=e.filter(e=>i(e.points)&&i(e.world)).slice(0,2),o=(e,t)=>Math.hypot((e.x-t.x)*r,e.y-t.y);function s(e,r){let i=e.points[0],a=t[r],s=n[r],c=e.label===`Right`!=(r===`left`);return(a?Math.min(.45,o(i,a)):.22)+(s?.7*Math.min(.28,o(i,s.p)):.1)+(c?.18*e.score:0)}let[c,l]=a;if(!c)return{};let u=s(c,`right`)+(l?s(l,`left`):0)<s(c,`left`)+(l?s(l,`right`):0);return l?u?{right:c,left:l}:{left:c,right:l}:u?{right:c}:{left:c}}function py(e,t){let n=oy().add(e[5]).addScaledVector(e[9],2).add(e[13]).add(e[17]).multiplyScalar(.2).sub(e[0]),r=oy().subVectors(e[5],e[17]).cross(n).multiplyScalar(t);if(n.lengthSq()<1e-8||r.lengthSq()<1e-12)return null;n.normalize(),r.normalize();let i=oy().crossVectors(n,r).multiplyScalar(t);return{local:e.map(t=>{let a=oy().subVectors(t,e[0]);return new j(a.dot(n),a.dot(r),a.dot(i))}),rotation:new z().setFromRotationMatrix(new k().makeBasis(n.multiplyScalar(t),r,i))}}function my(e,t,n){let r=(e,t)=>e.map(e=>new j(-e.x*t,-e.y,-e.z*t)),i=py(r(e.points,n),t),a=py(r(e.world,1),t);if(!i||!a)return null;let o=(e,t)=>oy().subVectors(e[t+1],e[t]),s=(e,t)=>{let n=o(e,t),r=o(e,t+1),i=o(e,t+2);return[Math.atan2(-n.y,n.x),n.angleTo(r),r.angleTo(i),Math.atan2(n.z,Math.hypot(n.x,n.y))]},c=sy.map((e,t)=>{let n=5+4*t,r=s(a.local,n),o=s(i.local,n),c=iy(r[1],o[1],.23),l=ay(c,.28,1.46),u=ry(iy(ry(.8*r[0]+.2*o[0],0,1.1),[1.22,1.37,1.41,1.43][t],.98*l),.025,1.44),d=ry(c*1.1,.035,t?1.65:1.53),f=ry(.3*r[2]+.49*d,.025,t?1:.89),p=[.072,.01,-.038,-.115][t];return{a:u,b:d,c:f,fan:ry(iy(o[3],r[3],.35)-p,-.31,.31)*(1-l)+l*(-p*(t?.72:.15))}}),l=o(a.local,1),u=o(a.local,2),d=o(a.local,3),f=ay((l.angleTo(u)+u.angleTo(d)-.45)/1.18,.18,.92),p=a.local[5].distanceTo(a.local[17]),m=(a.local[4].z-a.local[5].z)/p;return{digits:c,fold:f,opening:ry(.32*(Math.atan2(l.z,l.x)-.49)+.72*m,.08,.64),rotation:i.rotation.slerp(a.rotation,.32)}}function hy(e,t,n,r,i,a){for(let o=0;o<4;o++){let s=r.digits[o],c=[s.a,s.b,s.c];for(let r=0;r<3;r++)e(t+sy[o]+cy[r])?.rotation.set(0,r?0:-n*s.fan*a,-n*iy(i,c[r],a),`ZYX`)}let o=r.fold*a,s=4*o*(1-o),c=e=>1-ay(r.digits[e].b*a/1.53,.1,.8),l=c(0)*(.06+.94*c(1))*o,u=r.opening*a*(1-o)+.39*o+.36*s-.21*l,d=1.08*o*(2-o)-.36*l;e(t+`Thumb`+ly[0])?.rotation.set(.22*o+.08*l,-n*u,-n*d,`XYZ`),e(t+`Thumb`+ly[1])?.rotation.set(.22*o,n*(.31*o-.21*s+.13*l),-n*.04*o,`XYZ`);let f=e(t+`Thumb`+ly[2]);f?.rotation.set(0,n*(.85*o-.1*a),0),f?.rotateOnAxis(uy[n===1?0:1],.73*o)}function gy(e,t,n){let r=e.parent.getWorldQuaternion(new z).invert().multiply(t),i=2*Math.atan2(r.x,r.w),a=n+Math.atan2(Math.sin(i-n),Math.cos(i-n)),o=new z().setFromAxisAngle(new j(1,0,0),-i),s=new U().setFromQuaternion(o.multiply(r),`XYZ`);return new U(ry(a,-1.52,1.42),ry(s.y,-.43,.43),ry(s.z,-.61,.58),`XYZ`)}function _y(e){let t={};return{sample:function(e,n,r,i){let a={};for(let e of dy)t[e]&&i-t[e].time<380&&(a[e]=t[e]);let o=fy(e,r,a,n);for(let e of dy){let r=o[e];if(!r)continue;let a=my(r,e===`left`?1:-1,n);if(!a)continue;let s=t[e]??={mix:0};Object.assign(s,{goal:a,time:i,p:r.points[0]})}},drive:function(n,r,i,a,o,s,c,l){let u=t[n];if(!u)return;let d=l&&i-u.time<290,f=1-Math.exp(-a/(.025+o*.11));if(u.mix=iy(u.mix,Number(d),d?f:1-Math.exp(-a/.115)),u.mix<.002&&!d){delete t[n];return}let{goal:p}=u;u.pose||={...p,digits:p.digits.map(e=>({...e})),rotation:p.rotation.clone()};let{pose:m}=u;m.rotation.slerp(p.rotation,f);for(let e of[`fold`,`opening`])m[e]=iy(m[e],p[e],f);for(let e=0;e<4;e++)for(let t of[`a`,`b`,`c`,`fan`])m.digits[e][t]=iy(m.digits[e][t],p.digits[e][t],f);if(hy(e,n,r,m,.19-.155*s,u.mix),u.aim=iy(u.aim??0,Number(!!c&&d),f),!(u.aim<.002))return()=>{let t=e(n+`Hand`),r=gy(t,m.rotation,u.roll??t.rotation.x);u.roll=r.x,t.quaternion.slerp(new z().setFromEuler(r),u.aim)}},reset:()=>{t={}}}}function e2(e,t,n,r){let i=e(`hands`),a=e(`handStatus`),o=e(`handLine`),s=a.textContent,c,l,u,d,f=!1,p=!1,m=0,h=-1;function g(t){e(`hd`).classList.toggle(`ok`,t>0),e(`handCount`).textContent=t?t+` 只手`:`未入镜`}function _(){l?.abort(),l=null,u?.terminate(),u=null,f=p=!1,m=0,h=-1,o.hidden=!0,a.textContent=i.checked?`等待摄像头就绪`:s}function v(e){console.warn(`Hand tracking unavailable`,e),i.checked=!1,_(),a.textContent=`双手识别不可用，重新勾选可重试`}async function y(){if(_(),!i.checked||!c)return;l=new AbortController;let{signal:e}=l;a.textContent=`正在加载双手识别…`;try{let{hand:i,detector:s}=await n(e,`hands`);if(e.aborted)return;let l=URL.createObjectURL(new Blob([s],{type:`text/javascript`}));e.addEventListener(`abort`,()=>URL.revokeObjectURL(l),{once:!0}),u=new Worker(l),u.onerror=t=>{e.aborted||v(t)},u.onmessage=({data:n})=>{if(e.aborted)return;if(n.error){v(n.error);return}if(n.ready){d??=_y(t),f=!0,g(0),o.hidden=!1,a.textContent=`WebGPU 已就绪 · 手腕和手指完整入镜效果更好`;return}p=!1;let i=performance.now();d.sample(n.items,n.aspect,r(i),i),g(n.items.length)},u.postMessage({init:{...c,hand:i}},[i])}catch(t){e.aborted||v(t)}}return i.onchange=y,{start({vision:e}){c={vision:e},y()},stop(){_(),c=null,d?.reset()},capture:async function(e,t){if(!f||p||t-m<55||h===e.currentTime||e.readyState<2)return;m=t,h=e.currentTime,p=!0;let n=u;try{let r=await createImageBitmap(e);n===u?n.postMessage({frame:r,time:Math.round(t)},[r]):r.close()}catch(e){n===u&&v(e)}},drive(...e){return d?.drive(...e,f)}}}function t2(e,t,n,r){let{renderer:i,scene:a,camera:o,controls:s,ground:c,setview:l}=t,u=e=>t.rig.bone(e),d=t=>e.querySelector(`#`+t),f=0,p=!0,m=!1,h,g,_=!1,v=!1,y=0,b=null,x=null,S=0,C=0,w={},T=-1,E=0,D=0,O=0,ee={},k=150,A=0,te=.02,j=!1,ne=d(`input`),re=new dt,ie=gv(o,s,u),ae=mv(),oe={},M=(e,t=0,n=1)=>Math.max(t,Math.min(n,e)),N=(e,t,n=1)=>oe[e]=P.lerp(oe[e]??t,Number.isFinite(t)?t:0,M(n)),se=(e,t)=>e.classList.toggle(`ok`,t),ce=d(`msg`);function F(e,t=0){!t&&performance.now()<=E||(ce.textContent!==e&&(ce.textContent=e),E=performance.now()+t)}let I=d(`viewport`);t.settings=uv(e,d,i.domElement,r).settings;let le=innerWidth,L=innerHeight,ue=1;function de(t){for(let n of e.querySelectorAll(`[data-shot]`)){let e=+n.dataset.shot===t;n.classList.toggle(`selected`,e),n.setAttribute(`aria-pressed`,String(e))}}function fe(){let e=ue/s.getDistance(),t=Math.round(100*e)+`%`;d(`scale`).textContent!==t&&(d(`scale`).textContent=t),d(`zoomIn`).disabled=e>=3.99,d(`zoomOut`).disabled=e<=.501}function pe(e){let t=e?M(ue/s.getDistance()*e,.5,4):1;o.position.sub(s.target).setLength(ue/t).add(s.target),s.update()}d(`scale`).onclick=()=>pe(0),d(`zoomIn`).onclick=()=>pe(1.15),d(`zoomOut`).onclick=()=>pe(1/1.15),s.addEventListener(`change`,fe);function R(n=f,r=!1){f=n,de(n);let i=le/L,a=n===1,c=n===2,u=e.classList.contains(`hide`),d=le<=720,p=L<430,h=!u&&e.querySelector(`.shots`).offsetHeight,g=u?L*.035:p?L*.09:d?m?88:66:L*.068,_=h?h+(p?15:42):L*.045,v=t.rig.frame,y,b,x,S=0,C;if(v){let{head:e,centre:t}=v,n=c?e:t;S=n.x,C=n.z,b=a?v.height*1.035:c?Math.max(.26*v.height,2.2*(v.top-e.y)):.57*v.height,y=a?(v.top+v.bottom)/2:v.top-b*.5,x=v.height*(a?.61:c?.24:.4)}else b=a?1.965:c?.57:1.04,y=a?.946:1.93-b*.5,x=a?1.19:c?.38:.635,C=a?0:.044;let w=Math.max(L*.5,L-g-(a?_:0)),T=Math.max(b*L/w,x/i),E=a?y+(g-_)*.5*T/L:Math.min(y+g*.5*T/L,y+b*.5-T*(.5-g/L)),D=T/(2*Math.tan(o.fov*Math.PI/360));if(s.minDistance=D/4,s.maxDistance=D*2,r){let e=o.position.clone().sub(s.target).multiplyScalar(D/ue);s.target.y+=E-r.cy,o.position.copy(s.target).add(e),s.update()}else l(0,E,T,`stand`,0,S,C);ue=D,me={cy:E},fe()}let me;function he(){I.clientWidth&&I.clientHeight&&(le=I.clientWidth,L=I.clientHeight,i.setSize(le,L,!1),o.aspect=le/L,o.updateProjectionMatrix(),ge())}function ge(){s.enabled&&!r.aborted&&R(f,me)}let _e=new ResizeObserver(he);_e.observe(I),r.addEventListener(`abort`,()=>{_e.disconnect(),s.removeEventListener(`change`,fe)},{once:!0});function et(t,n){d(`motion`).dataset.state=t,d(`motion`).setAttribute(`aria-label`,n),d(`motion`).querySelector(`span`).textContent=n,e.toggleAttribute(`data-paused`,t===`play`)}function z(t=!1){if(!m||!d(`match`).checked||!x||!H(performance.now(),C))return!1;let n=ie.sample(x,C,+d(`lens`).value,t);return n&&de(-1),e.querySelector(`.zoom`).hidden=n||!s.enabled,n}function tt(t){d(`match`).checked=t,d(`lensPanel`).hidden=!t,t?z(!0)||F(`匹配镜头需要开启摄像头并露出双肩`,2100):(ie.clear(),e.querySelector(`.zoom`).hidden=!1)}d(`match`).onchange=()=>{tt(d(`match`).checked),d(`match`).checked||R()},d(`lens`).addEventListener(`input`,()=>z(!0),{signal:r}),e.querySelectorAll(`[data-shot]`).forEach(e=>e.onclick=()=>{tt(!1),R(+e.dataset.shot)}),e.querySelectorAll(`[data-bg]`).forEach(t=>t.onclick=()=>{e.classList.remove(`green`,`dark`),t.dataset.bg&&e.classList.add(t.dataset.bg),c.visible=t.dataset.bg!==`green`,e.querySelectorAll(`[data-bg]`).forEach(e=>{e.classList.toggle(`selected`,t===e),e.setAttribute(`aria-pressed`,String(t===e))})}),d(`self`).onclick=()=>{d(`self`).textContent=ne.classList.toggle(`off`)?`查看摄像头`:`隐藏摄像头`};let B=0,V=()=>M(k*2.5,155,S===A?1650:430),nt=()=>M(k*3.5,430,C===B?1650:700);function rt(e,t,n,r,i=v){return t>0&&(e-t<r||i&&t===n&&e-t<8e3)}function H(e,t){return rt(e,t,B,nt(),ot.active?ot.pending:v)}function it(){if(!b||!rt(performance.now(),S,A,V())){F(`请面向镜头，让双眼和嘴巴清晰入镜`,2250);return}if(Math.max(b.l,b.r)>.55){F(`请睁开双眼后再校准`,1900);return}let e=H(performance.now(),C)?x:null;d(`match`).checked&&(!e||!z(!0))?F(`请露出双肩，保持身体直立后再校准`,2250):(at.calibrate(performance.now()),w={...b,sy:e?.yaw??0,sl:e?.lean??0,sp:e?.hip?e.pitch:0,levelGaze:!e?.hip},F(`已校准 · 试试眨眼、张嘴和转肩`,2300))}d(`zero`).onclick=()=>{tt(!1),R(),m&&F(`已重置镜头`,1250)},d(`motion`).onclick=()=>{m?it():(p=!p,et(p?`pause`:`play`,p?`暂停演示`:`继续演示`),F(p?`动作演示中`:`演示已暂停`,80))};let U=e2(d,u,n,e=>x&&H(e,C)?x.wrists:void 0),at=ty(e,d,n,F),ot=ny(e,d,n,function(e,t,n){if(e!==void 0&&(B=n,e)){x=ae(e,t,w.sp??0),C=n,z();for(let t of[`left`,`right`])e[t]&&(ee[t]={pose:e[t],time:n})}},function(){ae=mv(),x=null,ee={},C=B=0,w={...w,sy:0,sl:0,sp:0,levelGaze:!1},s.enabled||(ie.clear(),e.querySelector(`.zoom`).hidden=!1,r.aborted||R())},F),st;function W(t){at.stop(),ot.stop(),U.stop(),st?.abort(),st=null,delete e.dataset.inference;let n=!s.enabled;m=!1,_=!1,v=!1,h?.getTracks().forEach(e=>e.stop()),ne.srcObject=null,h=null,g?.terminate(),g=null,ie.clear(),e.querySelector(`.zoom`).hidden=!1,r.aborted||(n?R():ge()),b=x=null,w={},ee={},T=-1,S=C=B=0,O=0,A=0,k=150,p=!0,d(`readout`).hidden=!0,d(`fps`).textContent=``,d(`cam`).classList.remove(`on`),d(`cam`).disabled=!i.backend.isWebGPUBackend,d(`cam`).querySelector(`span`).textContent=`开启摄像头`,et(`pause`,`暂停演示`),d(`mode`).querySelector(`i`).classList.remove(`active`),i.backend.isWebGPUBackend&&F(t||`动作演示中`,2600)}function ct(e){console.error(e);let t={NotAllowedError:`没有摄像头权限，请在浏览器设置中允许访问`,NotFoundError:`没有检测到摄像头`,NotReadableError:`摄像头正在被占用，请关闭其他使用它的软件`};if(/WebGPU/.test(e.message))return W(`WebGPU 跟踪不可用，请检查设备和浏览器支持`);W(t[e.name]||`跟踪未能启动，请检查网络或用新版 Chrome、Edge 重试`)}d(`cam`).disabled=!1,d(`cam`).onclick=async function(){if(st){W();return}st=new AbortController;let t=st.signal;d(`cam`).disabled=!0,F(`等待摄像头授权 · 仅在本机处理`,2500);try{if(!i.backend.isWebGPUBackend){W(`摄像头动捕需要支持 WebGPU 的设备与浏览器`);return}if(!navigator.mediaDevices?.getUserMedia){W(`请使用 HTTPS 或 localhost 打开摄像头`);return}let r=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:`user`,frameRate:{ideal:30}},audio:!1});if(t.aborted){r.getTracks().forEach(e=>e.stop());return}if(h=r,ne.srcObject=h,await ne.play(),t.aborted)return;h.getVideoTracks()[0].addEventListener(`ended`,()=>W(`摄像头已断开`),{signal:t}),F(`正在准备人脸和姿态模型…`,3e3),d(`cam`).disabled=!1,d(`cam`).classList.add(`on`),d(`cam`).querySelector(`span`).textContent=`关闭摄像头`;let a=await n(t);if(t.aborted)return;let o=[];function s(e,t=`text/javascript`){let n=URL.createObjectURL(new Blob([a[e]],{type:t}));return o.push(n),n}t.addEventListener(`abort`,()=>o.forEach(e=>URL.revokeObjectURL(e)),{once:!0});let c={face:a.face,pose:a.pose,vision:s(`vision`)};g=new Worker(s(`track`)),g.onerror=e=>{t.aborted||ct(e)},g.onmessage=n=>{if(t.aborted){n.data.frame?.close(),n.data.crop?.close();return}let{ready:r,f:i,error:a}=n.data;if(a){ct(Error(a));return}if(r){e.dataset.inference=`WebGPU`,_=!0,U.start(c),ot.start(),at.start(),D=performance.now(),F(`正视镜头，露出双肩，放松嘴巴后点校准`,3e3);return}v=!1;let o=performance.now();A&&(k=k*.64+.36*Math.min(2200,o-A)),A=o,i&&(b=i,S=o),at.sample(n.data),ot.sample(n.data,o),O++,o-D>=1e3&&(d(`fps`).textContent=Math.round(1e3*O/(o-D))+` fps`,D=o,O=0)},g.postMessage({init:c},[c.face,c.pose]),m=!0,p=!1,ge(),et(`calibrate`,`校准`),d(`readout`).hidden=!1,d(`mode`).querySelector(`i`).classList.add(`active`)}catch(e){t.aborted||ct(e)}},window.addEventListener(`pagehide`,()=>W(),{signal:r});let lt,ut=!1;r.addEventListener(`abort`,()=>{cancelAnimationFrame(lt),W()},{once:!0});let ft=i.backend.device?.queue;i.onDeviceLost=()=>{r.aborted||(cancelAnimationFrame(lt),W(`WebGPU 设备已断开，请重新进入动捕`),d(`cam`).disabled=!0)};async function pt(e){if(v||!_||e-y<30||T===ne.currentTime||ne.readyState<2)return;T=ne.currentTime,y=e,v=!0;let t=g;try{let n=await createImageBitmap(ne);t===g&&m?g.postMessage({frame:n,time:Math.round(e),refine:ot.needsFrame,glr:at.needsFrame},[n]):n.close()}catch(e){t===g&&ct(e)}}let mt=m0(),ht=0,gt=0;function _t(){let e=performance.now();if(m&&e-gt<ot.frameInterval(e)){lt=requestAnimationFrame(_t);return}let n=re.getDelta(),r=Math.min(.09,n);n>0&&n<2.5&&(te=te*.89+n*.11),!p&&!m&&j&&(i.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(21e5/(le*L)))),j=!1),(p||m)&&te>.068&&!j&&ht>.48&&(j=!0,i.setPixelRatio(Math.max(.52,Math.min(1,Math.sqrt(445e3/(le*L)))))),m&&(pt(e),U.capture(ne,e)),ht+=r;let c=ht,l=Number(d(`ease`).value),h=1-Math.exp(-r/(.028+.19*l)),g=m&&b&&(S>gt||rt(e,S,A,V()))?b:null,y=m&&x&&(C>gt||H(e,C))?x:null;m&&_&&(se(d(`fd`),!!g),se(d(`bd`),!!y),F(v&&A&&e-A>V()?`等待下一帧识别结果…`:g?y?ot.active?`跟踪中 · InstantHMR`:`跟踪中 · 面部与躯干`:`面部跟踪中 · 退后一些让双肩入镜`:y?`躯干跟踪中 · 请正视镜头`:`寻找面部与双肩…`));let{rig:T}=t,{setLegs:E,fitArm:D,trackedArm:O}=T;T.reset();let k=mt(at.refine(g,w,e),w,r,l,Number(d(`gain`).value),p?f0(c):null),ae=m&&!y?1-Math.exp(-r/.38):h,oe=N(`lean`,y?M(y.lean-(w.sl??0),-.5,.5):p?.03*Math.sin(c*Math.PI/3):0,ae),ce=N(`sy`,y?M(y.yaw-(w.sy??0),-.8,.8):p?.32*k.yaw:0,ae),I=N(`sp`,y?M(y.pitch-(w.sp??0),-.45,.5):0,ae),ue=N(`follow`,!g&&y?.9:0,h);tv(u,k,oe,ce,I,ue);let de=d(`legs`).checked&&y?.legs,fe=1-Math.exp(-r/(.095+.18*l)),pe=(e,t,n)=>Math.abs(e)<t?0:Math.sign(e)*Math.min(n,Math.abs(e)-t);E([0,1].map(e=>{let t=de?.[e],n=N(`hip`+e,t?M(pe(t.hip,.07,1.34),-.31,1.34):0,fe),r=N(`knee`+e,t?M(t.knee-.075,0,1.83):0,fe),i=N(`open`+e,t?M(pe(t.open,.036,.46),-.07,.46):0,fe),a=N(`foot`+e,t?pe(t.foot,.09,.42):0,fe);return{hip:n,knee:r,open:i,ankle:M(n-r+a,-.419,.559)}}));let R=p&&f!==2?M((Math.sin(.85*c+.2)-.39)*2.48):0;for(let[t,n]of[[`left`,1],[`right`,-1]]){let i=ee[t],a=y&&d(`arms`).checked&&i&&(i.time>gt||H(e,i.time))?O(i.pose):null,o=n===1?R:0,s=N(`down`+t,a?a.swing:P.lerp(gh.swing,.632,o),h),f=N(`fwd`+t,a?a.lift:P.lerp(gh.lift,.29,o),h),p=N(`bend`+t,a?a.flex:P.lerp(gh.flex,1.91,o),h),m=N(`up`+t,a?a.up:o,h),g=N(`rest`+t,a?0:1-o,h),_=N(`turn`+t,a?.turn??0,h),v=N(`plane`+t,o,h);for(let e of[`Index`,`Middle`,`Ring`,`Little`])for(let r of[`Proximal`,`Intermediate`,`Distal`])u(t+e+r)?.rotation.set(0,0,-n*(.19-.155*m));let b=U.drive(t,n,e,r,l,m,a);D(t,n,s,f,p,v,m,o*.28*Math.sin(6*c),g,_,b)}D.separate?.(),T.driveFace(k.expressions),m&&(d(`mm`).value=k.jaw,d(`mb`).value=Math.max(k.left,k.right),d(`ms`).value=y?M(Math.abs(oe)*2+Math.abs(ce)):0),gt=e,T.update(r),ie.draw(r,w)||s.update(),ut||m&&!_||(i.render(a,o),ft&&(ut=!0,ft.onSubmittedWorkDone().then(()=>{ut=!1},()=>{ut=!1}))),lt=requestAnimationFrame(_t)}return I.clientWidth?he():R(),ft||(d(`handStatus`).textContent=`跟踪需要 WebGPU`,d(`cam`).disabled=!0,d(`hands`).disabled=!0,d(`faceModel`).disabled=!0,d(`faceStatus`).textContent=`跟踪需要 WebGPU`,d(`bodyModel`).disabled=!0,d(`bodyStatus`).textContent=`跟踪需要 WebGPU`,F(`当前为 WebGL 预览，摄像头动捕需要 WebGPU`,1/0)),_t(),function(){ie.clear(),ie=gv(o,s,u);let e=t.rig.frame;c.position.set(e?.centre.x??0,(e?.bottom??0)+.002,e?.centre.z??0),c.scale.setScalar(e?e.height/1.87:1),R(),d(`match`).checked&&z(!0)}}async function n2(e,t,n,i){let a=new ie({antialias:!0,alpha:!0});await a.init();function s(){let{backend:e}=a;a.onDeviceLost=()=>{},a.dispose(),e.isWebGPUBackend?(e.context.unconfigure(),e.device.destroy()):e.gl.getExtension(`WEBGL_lose_context`)?.loseContext(),a.domElement.remove()}if(i.aborted){s();return}e.dataset.renderer=a.backend.isWebGPUBackend?`WebGPU`:`WebGL 2`,a.setSize(innerWidth,innerHeight,!1),a.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(21e5/(innerWidth*innerHeight)))),e.querySelector(`#engineName`).textContent=e.dataset.renderer,e.querySelector(`#viewport`).prepend(a.domElement);let l=new C,u=new c(14,innerWidth/innerHeight,.01,100),d=new r(u,a.domElement);d.enablePan=!0;let f=sg(a,l);i.addEventListener(`abort`,()=>{d.dispose(),uh.deepDispose(l),f(),s()},{once:!0});let p=document.createElement(`canvas`);p.width=p.height=256;let m=p.getContext(`2d`),h=m.createRadialGradient(128,128,0,128,128,128);h.addColorStop(0,`#15142768`),h.addColorStop(.5,`#191b2a24`),h.addColorStop(1,`#191b2a00`),m.fillStyle=h,m.fillRect(0,0,256,256);let g=new o(new T(.93,.59),new gt({map:new L(p),transparent:!0,depthWrite:!1}));g.rotation.x=-Math.PI/2,g.position.y=.002,l.add(g);let _=await lv(t);if(i.aborted){_.dispose();return}l.add(_.vrm.scene);function v(e=`stand`,t=0){let{bone:n,expr:r,setArm:i}=_;if(_.reset(),e!==`T`){for(let[r,a]of[[`left`,1],[`right`,-1]]){let o=e===`wave`&&a===1;i(r,a,o?.632:gh.swing,o?.33:gh.lift,o?1.91:gh.flex,+!!o,+!!o,o?.3*Math.sin(t*6):0,+!o);for(let e of[`Index`,`Middle`,`Ring`,`Little`])for(let t of[`Proximal`,`Intermediate`,`Distal`])n(r+e+t)?.rotation.set(0,0,-a*(o?.05:.19))}e===`wave`&&(r(`happy`,.66),n(`head`).rotation.z=-.095),e===`blink`&&r(`blink`,1),e===`talk`&&r(`aa`,1),e===`turn`&&(n(`head`).rotation.set(.17,.47,-.06),n(`neck`)?.rotation.set(0,.21,0))}_.update(0)}let y={renderer:a,scene:l,camera:u,controls:d,ground:g,get rig(){return _},get vrm(){return _.vrm},setview:function(e=0,t=.956,n=2.06,r=`stand`,i=0,o=0,s=t>1.4?.044:0){v(r);let c=e*Math.PI/180,f=n/(2*Math.tan(u.fov*Math.PI/360));d.target.set(o,t,s),u.position.set(o+f*Math.sin(c)*Math.cos(i),t+f*Math.sin(i),s+f*Math.cos(c)*Math.cos(i)),d.update(),a.render(l,u)}},b=t2(e,y,n,i),x=t=>e.querySelector(`#`+t),S=x(`vrmFile`),w=x(`modelStatus`),E=x(`enhanced`);function D(){let t=x(`portrait`),n=t.getContext(`2d`),r=_.frame,i=r?.head.clone()??new j(0,1.714,.05);r&&(i.y+=(r.top-i.y)*.22);let o=r?Math.max(r.height*.24,2.3*(r.top-r.head.y)):.49,s=a.domElement,d=s.width,f=s.height,p=Math.min(d,f),m=new c(14,d/f,.01,100),h=o*f/p/(2*Math.tan(7*Math.PI/180));m.position.copy(i).add(new j(.21,0,1).normalize().multiplyScalar(h)),m.lookAt(i),g.visible=!1,v(),a.render(l,m),n.clearRect(0,0,t.width,t.height),n.drawImage(s,(d-p)/2,(f-p)/2,p,p,0,0,t.width,t.height),g.visible=!e.classList.contains(`green`),a.render(l,u)}function O(t){x(`modelName`).textContent=_.name,x(`modelVersion`).textContent=`VRM `+_.version,x(`downloadVRM`).hidden=!t,x(`restore`).hidden=t,e.querySelector(`.brand b`).textContent=_.canCorrect?`S18 动捕`:`VRM 动捕`,x(`enhanceRow`).hidden=!_.canCorrect,E.checked=_.enhanced,ee(),e.dataset.vrm=_.version,w.classList.remove(`error`),w.textContent=``,D()}O(!0);function ee(){_.enhanced=_.canCorrect&&E.checked,x(`driveInfo`).textContent=_.enhanced?`按姿势修正关节和吻部。关闭可对比基础绑定。`:`仅使用基础绑定。其他软件的灯光和约束支持可能不同。`}E.onchange=ee,x(`downloadVRM`).onclick=()=>{let e=document.createElement(`a`);e.href=URL.createObjectURL(new Blob([t],{type:`model/gltf-binary`})),e.download=`S18-Live-1.0.vrm`,e.click(),setTimeout(()=>URL.revokeObjectURL(e.href),3e4)};let k=!1;async function A(e){if(!(k||i.aborted)){k=!0,x(`importVRM`).disabled=x(`restore`).disabled=!0,w.classList.remove(`error`),w.textContent=`正在载入角色…`;try{let n=e?await e.arrayBuffer():t;if(i.aborted)return;let r=await lv(n);if(i.aborted){r.dispose();return}let a=_;_=r,l.add(_.vrm.scene),a.vrm.scene.removeFromParent();try{b()}catch(e){throw _=a,r.dispose(),l.add(_.vrm.scene),b(),e}a.dispose(),O(!e)}catch(e){console.warn(`VRM load failed`,e),w.classList.add(`error`),w.textContent=`无法打开，请选择自带贴图的有效 VRM 文件。已保留当前角色。`}finally{k=!1,x(`importVRM`).disabled=x(`restore`).disabled=!1}}}return x(`importVRM`).onclick=()=>S.click(),S.onchange=()=>{let e=S.files[0];S.value=``,e&&A(e)},x(`restore`).onclick=()=>A(null),e.addEventListener(`dragover`,e=>e.preventDefault(),{signal:i}),e.addEventListener(`drop`,t=>{t.preventDefault(),t.dataTransfer.files.length&&!e.classList.contains(`hide`)&&(y.settings(!0),A(t.dataTransfer.files[0]))},{signal:i}),x(`loading`).hidden=!0,y}var r2=`.studio{--ink:#202230;--secondary:#656a7d;--muted:#72788b;--rule:#e6e7ed;--accent:#6154e8;--tint:#efedff;--sky:radial-gradient(ellipse 77% 74% at 51% 39%,#fcfcff 0%,#f1f3fb 46%,transparent 95%), linear-gradient(126deg,#d5dbed 0%,#e5e6f4 49%,#c9d0e5 100%);--midnight:radial-gradient(ellipse at 50% 36%,#48516a,#161b2a 93%);--key:#00ef42;--top:env(safe-area-inset-top,0px);--bottom:env(safe-area-inset-bottom,0px);--left:env(safe-area-inset-left,0px);--right:env(safe-area-inset-right,0px);--bar:72px;--side:clamp(332px,25.6vw,390px);--pad:clamp(22px,2.05vw,32px);--edge:clamp(18px,1.8vw,32px);grid-template-columns:minmax(0,1fr) auto;grid-template-rows:calc(var(--bar) + var(--top)) minmax(0,1fr);color:var(--ink);--lightningcss-light:initial;--lightningcss-dark: ;color-scheme:light;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;background:#fff;grid-template-areas:"header header""viewport panel";font:14px/1.5 -apple-system,BlinkMacSystemFont,Inter,Helvetica Neue,Arial,PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif;display:grid;position:fixed;inset:0;overflow:hidden}.studio *,.studio :before,.studio :after{box-sizing:border-box}[hidden],.studio.hide .ui,.studio:not(.hide) #back{display:none!important}button,select,input{color:inherit;font:inherit;cursor:pointer;margin:0}button{white-space:nowrap;touch-action:manipulation;background:0 0;border:0;border-radius:11px;flex-shrink:0;justify-content:center;align-items:center;gap:8px;height:40px;padding:0 15px;font-weight:550;transition:background .16s,color .16s,box-shadow .16s,transform .16s;display:inline-flex}button:disabled,input:disabled,select:disabled{opacity:.48;cursor:default}button:active:not(:disabled){transform:scale(.97)}:focus-visible{outline-offset:2px;outline:3px solid #8b80ff}svg:not(.mark){stroke:currentColor;stroke-width:1.75px;stroke-linecap:round;stroke-linejoin:round;fill:none;flex:none;width:19px;height:19px;display:block}small,p{color:var(--secondary);margin:0;font-size:12px;font-weight:400;line-height:1.6}a{color:#5246d4;text-underline-offset:2px}button.secondary,.icon{background:#fff;border:1px solid #dfe1e9;box-shadow:0 1px 2px #23224108}.icon{color:#42475b;border-radius:10px;width:36px;height:36px;padding:0}header,.brand,#engine,#dock,.identity,.line,#mode,.shots,.privacy,.switch,#signals,#handLine,#measures label{align-items:center;display:flex}header{z-index:3;padding:var(--top) max(var(--edge),var(--right)) 0 max(var(--edge),var(--left));border-bottom:1px solid var(--rule);background:#fff;grid-area:header;gap:24px;position:relative}:host header{padding-left:calc(max(var(--left),var(--edge)) + 48px)}.brand{white-space:nowrap;gap:10px}.mark{width:36px;height:36px}.brand strong{letter-spacing:-.95px;font-size:22px;font-weight:730;line-height:1.15}.brand b{color:#63677a;letter-spacing:.2px;border-left:1px solid #dcdee6;margin-left:8px;padding-left:18px;font-size:14px;font-weight:500}#engine{color:var(--secondary);gap:8px;margin-left:auto;font-size:13px;font-weight:500}#engine i,#mode i,.dot{background:#adb2c1;border-radius:50%;flex:none;width:7px;height:7px;display:inline-block}[data-renderer=WebGPU] #engine i,.dot.ok,#mode i.active{background:#15b184}[data-renderer=WebGL\\ 2] #engine i{background:#d99935}#dock{gap:10px}#cam{color:#fff;background:var(--accent);min-width:145px;box-shadow:0 2px 4px #4d42b426,inset 0 1px #ffffff20}#cam.on{background:#cb3e4b}#cam:not(.on) .slash,#motion svg path{display:none}#motion[data-state=pause] .pause,#motion[data-state=play] .play,#motion[data-state=calibrate] .calibrate{display:block}#motion svg{width:17px;height:17px}#motion .pause{stroke-width:3.2px}#motion .play{fill:currentColor}#prefs{color:#474b5c;width:40px;margin-left:5px;padding:0}#prefs[aria-expanded=true]{color:#5144dc;background:var(--tint)}#prefs span{clip-path:inset(50%);width:1px;height:1px;position:absolute;overflow:hidden}#viewport{background:var(--sky);isolation:isolate;grid-area:viewport;min-width:0;min-height:0;position:relative;overflow:hidden;container-type:inline-size}.studio.dark #viewport{background:var(--midnight)}.studio.green #viewport{background:var(--key)}#viewport>canvas{touch-action:none;cursor:grab;width:100%;height:100%;display:block;position:absolute;inset:0}#viewport>canvas:active{cursor:grabbing}#viewport:before{content:"";pointer-events:none;background:radial-gradient(circle,#7f89ac45 .8px,#0000 1px) 0 0/19px 19px;position:absolute;inset:0;-webkit-mask-image:linear-gradient(90deg,#000,#0000 35% 65%,#000);mask-image:linear-gradient(90deg,#000,#0000 35% 65%,#000)}.green #viewport:before,.hide #viewport:before{display:none}#loading{text-align:center;color:#565872;pointer-events:none;position:absolute;inset:45% 0 auto}#loading:before{content:"";border:3px solid #e1e0f7;border-top-color:var(--accent);border-radius:50%;width:26px;height:26px;margin:0 auto 15px;animation:1s linear infinite turn;display:block}@keyframes turn{to{transform:rotate(360deg)}}.glass{color:var(--ink);-webkit-backdrop-filter:blur(22px)saturate(1.25);backdrop-filter:blur(22px)saturate(1.25);background:#ffffffd4;border:1px solid #ffffffd9;box-shadow:0 2px 4px #26305206,0 6px 24px #2227470a}.feedback,#clean,.shots,.zoom,#back{position:absolute}.feedback{top:var(--edge);left:max(var(--edge),var(--left));bottom:max(100px,var(--bottom) + 80px);pointer-events:none;max-width:calc(100% - 2 * var(--edge) - 120px);flex-direction:column;align-items:flex-start;gap:10px;display:flex}#mode,#clean{top:var(--edge);min-height:38px;font-size:13px;font-weight:500}#mode{border-radius:12px;gap:10px;max-width:min(410px,100%);padding:8px 14px 8px 16px;line-height:1.55}#mode i{background:var(--accent);box-shadow:0 0 0 4px #6252ee19}#mode i.active{background:#16ae81;box-shadow:0 0 0 4px #10b5801d}.studio[data-paused] #mode i{box-shadow:none;background:#8a8fa1}#clean{right:var(--edge);gap:6px;height:38px;padding:0 13px}#clean svg{width:18px;height:18px}.shots{left:50%;bottom:max(var(--bottom),28px);border-radius:20px;gap:3px;padding:6px;transform:translate(-50%);box-shadow:0 6px 30px #17234418,0 1px 4px #22264408}.shots button{color:#494c5e;border-radius:14px;min-width:94px;height:44px;font-weight:550}.shots .selected{color:#fff;background:#252636;box-shadow:0 2px 5px #1c1c381a}#zero{min-width:44px;margin-left:12px;padding:0;position:relative}#zero:before{content:"";background:#2d2d511f;width:1px;height:22px;position:absolute;left:-7px}.zoom{right:var(--edge);border-radius:16px;justify-items:center;padding:4px;display:grid;top:50%;transform:translateY(-50%)}.zoom button{font-variant-numeric:tabular-nums;width:43px;padding:0;font-size:12px;font-weight:600}#scale{height:32px;color:var(--secondary)}.studio.hide{display:block}.studio.hide #viewport{width:100%;height:100%}#back{right:16px;top:max(16px,var(--top));opacity:0;background:#ffffffed}#back:focus-visible{opacity:1}#readout{display:contents}#signals,#measures{pointer-events:auto;border-radius:12px;font-size:12px}#signals{gap:12px;height:40px;padding:0 13px}#signals[aria-expanded=true]{color:#5043ce}#measures{overscroll-behavior:contain;width:204px;padding:8px 12px 12px;overflow:auto}#signals span{align-items:center;gap:5px;display:flex}#signals svg{width:14px;transition:transform .2s}#signals[aria-expanded=true] svg{transform:rotate(180deg)}#fps{font-variant-numeric:tabular-nums;min-width:32px}#measures label,#handLine{color:var(--secondary);justify-content:space-between;gap:10px;margin:8px 0}#measures meter{width:70%;height:9px;accent-color:var(--accent)}meter::-webkit-meter-bar{background:#d9dceb;border:0}meter::-webkit-meter-optimum-value{background:var(--accent)}#input{border-radius:10px;width:100%;display:block;transform:scaleX(-1)}#input.off{opacity:0;pointer-events:none;width:1px;height:1px;position:absolute}@container (width<=720px){.feedback{gap:6px}#signals{height:36px}#measures{width:min(330px,100cqw - 2 * var(--edge));grid-template-columns:1fr auto;column-gap:12px;max-height:60%;display:grid;position:absolute;bottom:0}#measures label,#handLine,#self{grid-column:1;margin:4px 0}#input:not(.off){object-fit:cover;grid-area:1/2/6/3;align-self:center;width:clamp(90px,34cqw,135px);max-height:150px}}#self{width:100%;height:34px;margin-top:4px;font-size:12px}#panel{width:calc(var(--side) + var(--right));border-left:1px solid var(--rule);min-height:0;padding-right:var(--right);--space:clamp(17px,2.7vh,28px);background:#fff;flex-direction:column;grid-area:panel;display:flex;position:relative}#panelClose,#grip{display:none}#avatarControls{padding:var(--space) var(--pad) calc(var(--space) - 5px)}.identity{gap:8px}#portrait{background:linear-gradient(140deg,#efeefc,#d6dcf3);border-radius:14px;width:48px;height:48px;margin-right:4px;display:block}.name{flex:1;min-width:0}#modelName{text-overflow:ellipsis;white-space:nowrap;letter-spacing:-.15px;font-size:15px;font-weight:650;display:block;overflow:hidden}#modelVersion{margin-top:2px;display:block}#modelStatus:not(:empty){margin-top:9px;display:block}#modelStatus.error{color:#b83f45}[role=tablist]{padding:0 var(--pad);border-bottom:1px solid var(--rule);gap:12px;display:flex}[role=tab]{color:var(--secondary);border-radius:0;flex:1;gap:7px;height:48px;padding:0 5px;font-size:14px;position:relative}[role=tab] svg{width:17px;height:17px}[role=tab][aria-selected=true]{color:var(--accent);font-weight:650}[role=tab][aria-selected=true]:after{content:"";background:currentColor;border-radius:3px 3px 0 0;height:3px;position:absolute;bottom:-1px;left:3px;right:3px}.pages{scrollbar-width:thin;scrollbar-color:#dedfea transparent;overscroll-behavior:contain;min-height:0;padding:0 var(--pad);flex:1;scroll-padding:12px;overflow:auto}[role=tabpanel]{padding:var(--space) 0 calc(var(--space) + var(--bottom))}h2{letter-spacing:-.2px;margin:0 0 15px;font-size:16px;font-weight:650;line-height:1.5}h2:not(:first-child),#enhanceRow{border-top:1px solid var(--rule);margin-top:var(--space);padding-top:var(--space)}.line{justify-content:space-between;gap:8px;margin-bottom:8px}.line label{white-space:nowrap;font-weight:500}.line small{text-align:right;font-variant-numeric:tabular-nums;line-height:1.5}[data-face-model=glr] #faceStatus,[data-body-model=hmr] #bodyStatus{color:#078064}.pick+.pick{margin-top:calc(var(--space) - 4px)}.select{position:relative}.select svg{pointer-events:none;color:#5b6079;position:absolute;top:50%;left:13px;transform:translateY(-50%)}.select:after{content:"";pointer-events:none;border:1.7px solid #66697d;border-width:0 1.7px 1.7px 0;width:7px;height:7px;display:block;position:absolute;top:calc(50% - 5px);right:17px;transform:rotate(45deg)}select{appearance:none;background:#fafbfe;border:1px solid #dcdee9;border-radius:11px;width:100%;height:46px;padding:0 32px 0 42px;font-weight:500;display:block}option{background:#fff;font-size:14px}.switch{cursor:pointer;justify-content:space-between;gap:16px;min-height:40px;font-weight:500}.switch+.switch{margin-top:16px}.switch small{margin-top:3px;line-height:1.5;display:block}.switch input{appearance:none;background:#d1d4df;border-radius:20px;flex:none;width:38px;height:23px;transition:background .18s;position:relative}.switch input:before{content:"";background:#fff;border-radius:50%;width:17px;height:17px;transition:transform .18s;position:absolute;top:3px;left:3px;box-shadow:0 1px 3px #2527493d}.switch input:checked{background:var(--accent)}.switch input:checked:before{transform:translate(15px)}.switch:has(:disabled){cursor:default}h2+.switch{margin-top:-7px}.pages p,.pages small:not(.line small){line-height:1.65;display:block}.pages p{margin-top:9px}.adjust{grid-template-columns:1fr auto;align-items:center;gap:7px;margin-top:17px;font-weight:500;display:grid}.adjust output{color:var(--accent);font-variant-numeric:tabular-nums;font-size:13px;font-weight:600}input[type=range]{appearance:none;touch-action:pan-y;--rail:linear-gradient(to right,var(--accent) var(--level),#e6e7ef var(--level));background:0 0;grid-column:1/-1;width:100%;height:22px}input[type=range]::-webkit-slider-runnable-track{background:var(--rail);border-radius:3px;height:5px}input[type=range]::-moz-range-track{background:var(--rail);border-radius:3px;height:5px}input[type=range]::-webkit-slider-thumb{appearance:none;background:var(--accent);border:2px solid #fff;border-radius:50%;width:17px;height:17px;margin-top:-6px;box-shadow:0 1px 4px #33365850}input[type=range]::-moz-range-thumb{background:var(--accent);border:2px solid #fff;border-radius:50%}#defaults{height:36px;margin-top:15px;font-size:13px}#defaults svg{width:16px}.swatches{gap:12px;display:flex}.swatches button{flex-direction:column;flex:1;gap:8px;min-width:0;height:auto;padding:0;font-size:13px}.swatches i{background:var(--sky);border-radius:10px;width:100%;height:55px;display:block;position:relative;box-shadow:inset 0 0 0 1px #1418350c}.swatches [data-bg=dark] i{background:var(--midnight)}.swatches [data-bg=green] i{background:var(--key)}.swatches .selected{color:var(--accent)}.swatches .selected i{outline-offset:2px;outline:2px solid}.swatches .selected i:after{content:"";background:white var(--check) no-repeat center / 13px;--check:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24'%3E%3Cpath d='m5 12 5 5L19 6' fill='none' stroke='%23554bdc' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");border-radius:50%;width:17px;height:17px;display:block;position:absolute;bottom:6px;right:6px}.privacy{color:var(--muted);padding:16px var(--pad) calc(16px + var(--bottom));border-top:1px solid var(--rule);background:#fafbfe;flex:none;gap:7px;font-size:12px}.privacy svg{width:16px;height:16px}@media (hover:hover){.icon:hover,button.secondary:hover,#prefs:hover,.zoom button:hover,.shots button:not(.selected):hover{background:#edeff7}select:hover{border-color:#afaec3}[role=tab]:hover{color:var(--accent)}#cam:not(.on):hover{background:#5246d7}#cam.on:hover{background:#b23340}#clean:hover{background:#fff}}@media (max-height:740px){#panel{--space:17px}.switch+.switch{margin-top:10px}.privacy{display:none}.shots{bottom:max(16px,var(--bottom))}.select select{height:42px}h2{margin-bottom:12px}}@media (max-width:980px){.studio{--side:310px;--pad:19px;--edge:16px;--bar:62px}header{gap:16px}.brand b,.zoom{display:none}.identity{gap:6px}#modelName{font-size:14px}#portrait{width:42px;height:42px}}@media (max-width:760px),(max-height:530px){.studio{--bar:56px;--pad:19px;--edge:14px}header{gap:12px}.mark{width:31px;height:31px}.brand{gap:8px}.brand strong{letter-spacing:-.7px;font-size:19px}#engine{gap:6px;font-size:12px}#clean{width:38px;height:36px;min-height:36px;padding:0}#clean span{clip-path:inset(50%);width:1px;position:absolute;overflow:hidden}#mode{min-height:34px;padding:6px 12px;font-size:12px}.shots{border-radius:18px;gap:1px;padding:5px}.shots button{border-radius:13px;gap:6px;min-width:0;height:41px;padding:0 13px;font-size:13px}.shots svg{width:17px;height:17px}#zero{min-width:40px}.feedback{max-width:calc(100% - var(--left) - var(--right) - 83px);bottom:84px}.zoom{display:none}.icon{width:38px;height:38px}#panelClose{box-shadow:none;background:#f2f3f8;border:0;display:flex}[role=tab]{height:41px}#panel{--space:15px}#portrait{width:40px;height:40px}#avatarControls{padding:4px var(--pad) 8px}.identity{gap:6px}select{height:42px}h2{margin-bottom:10px;font-size:15px}.switch+.switch{margin-top:10px}.privacy{display:none}}@media (max-width:760px) and (orientation:portrait){.studio{--dock:calc(72px + var(--bottom));grid-template-columns:minmax(0,1fr);grid-template-areas:"header""viewport""panel""controls";grid-template-rows:calc(var(--bar) + var(--top)) minmax(0,1fr) auto var(--dock)}:host header{padding-left:calc(51px + var(--left))}#dock{z-index:5;border-top:1px solid var(--rule);padding:11px max(15px,var(--right)) calc(11px + var(--bottom)) max(15px,var(--left));height:var(--dock);background:#fff;gap:10px;position:fixed;bottom:0;left:0;right:0}#dock button{border-radius:14px;height:46px;padding:0 12px}#cam{flex:1;order:-1;min-width:0}#motion,#prefs{color:#454a61;width:70px;box-shadow:none;border:0;flex-direction:column;justify-content:center;gap:3px;margin:0;padding:0;font-size:11px}#dock svg{width:21px;height:21px}#prefs span{clip-path:none;width:auto;height:auto;line-height:1.25;position:static}#prefs[aria-expanded=true]{color:var(--accent)}#panel{z-index:2;width:100%;height:clamp(242px,51dvh,calc(100dvh - var(--dock) - var(--top) - 265px));border-left:0;border-radius:22px 22px 0 0;max-height:min(540px,55dvh);padding-right:0;position:relative;box-shadow:0 -8px 34px #2426450b}#tracking h2,#tuning h2,#scene h2:not(:last-of-type){display:none}#tuning .adjust{gap:4px;margin:0 0 10px}#defaults{height:34px;margin-top:10px}#enhanceRow{margin-top:12px;padding-top:8px}#enhanceRow .switch{margin:0}#scene .switch{border-top:1px solid var(--rule);min-height:54px;margin-top:14px;padding-top:10px}#scene h2:last-of-type{margin:10px 0 0;padding-top:10px}#scene h2+p{margin-top:4px}#tracking .pick{grid-template-columns:1fr minmax(180px,56%);align-items:center;column-gap:10px;display:grid}#tracking .line{margin:0;display:block}#tracking .line small{text-align:left;display:block}.pick p{grid-column:1/-1}#tracking .switch{min-height:44px}#tracking .switch+.switch{margin-top:6px}#tracking h2+.switch{border-top:1px solid var(--rule);min-height:54px;margin-top:14px;padding-top:10px}#grip{touch-action:none;cursor:grab;flex:none;height:22px;padding-top:8px;display:block}#grip:after{content:"";background:#d9dbe5;border-radius:4px;width:36px;height:4px;margin:auto;display:block}#viewport{margin-bottom:-18px}.studio.hide #viewport{margin-bottom:0}.studio:has(#panel[hidden]) #viewport{margin-bottom:0}.studio:has(#panel:not([hidden])) .shots{display:none}.studio:has(#panel:not([hidden])) #readout{display:none}.shots{bottom:20px}.studio:not(.hide):has(#panel:not([hidden])) #mode{min-height:30px;font-size:11px}}@media (max-width:355px){.studio{--pad:13px}.shots button{padding-inline:9px}#dock{gap:4px}#dock button:not(#cam){width:63px}#modelName{font-size:13px}.icon{width:34px}#portrait{width:35px;height:35px;margin:0}#tracking .pick{grid-template-columns:1fr minmax(165px,56%)}.pick .select svg{left:8px}.pick select{padding-inline:31px 26px;font-size:13px}.pick .select:after{right:13px}}@media (max-height:530px) and (orientation:landscape),(max-width:760px) and (orientation:landscape){.studio{--side:min(315px,44vw);--bar:50px;--pad:14px;--edge:10px}.brand b,#engine,.zoom{display:none}header{gap:7px}.brand{margin-right:auto}#dock{gap:6px}#dock button{border-radius:10px;height:36px;padding:0 10px;font-size:12px}#dock #cam{min-width:0}#prefs{margin:0}#avatarControls{padding:9px var(--pad)}#panel{--space:12px}#portrait{width:34px;height:34px;margin:0}#panelClose{display:none}.icon{width:34px;height:34px}.shots{bottom:max(9px,var(--bottom));padding:4px}.shots button{border-radius:11px;gap:4px;height:34px;padding:0 9px;font-size:12px}.feedback{bottom:max(62px,var(--bottom) + 50px)}#mode{font-size:11px}#clean{right:max(var(--edge),var(--right))}.studio:has(#panel:not([hidden])) #readout{display:none}@media (max-width:650px){.shots button{padding-inline:8px}.shots [data-shot] svg,.brand strong,#motion span{display:none}#panel{--pad:10px}.identity,[role=tablist]{gap:3px}[role=tab]{gap:4px;font-size:13px}#modelName,select{font-size:13px}#portrait{display:none}#dock button{width:auto}#motion{width:40px}}}@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`,i2=`<div class="studio">
  <header class="ui">
    <div class="brand">
      <svg class="mark" viewBox="0 0 40 40" aria-hidden="true" fill="none">
        <path fill="#202234" d="M2.9 3Q3 1 5 2L15 8l5-1 5 1 10-6q2-1 2 1l-.6 13 2 8-9 6.5-5.7 6.6-3.7 1-3.7-1-5.7-6.6-9-6.5 2-8z"/>
        <path fill="white" d="m6 6 5.4 4.5-4.9 3.3zm28 0-5.4 4.5 4.9 3.3zM20 12l2.5 9.4 6-6.3 4 1.6 2.8 6.3-8.8 5.4-4.3 5.5-2.2.6-2.2-.6-4.3-5.5L4.7 23l2.8-6.3 4-1.6 6 6.3z"/>
        <path fill="#202234" d="M9.5 19.5 17 22l-1.5 2.4-4-1.8zM30.5 19.5 23 22l1.5 2.4 4-1.8zM16.3 29Q20 27 23.7 29l-1.1 2.2-2.6 1.4-2.6-1.4z"/>
        <circle cx="13.7" cy="22" r="1.3" fill="#ffaf43"/><circle cx="26.3" cy="22" r="1.3" fill="#69b6ff"/>
      </svg>
      <strong>Husky Live</strong><b>S18 动捕</b>
    </div>
    <span id="engine"><i></i><span id="engineName">连接中</span></span>
    <div id="dock">
      <button id="motion" aria-label="暂停演示" class="secondary" data-state="pause">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="pause" d="M8 5v14m8-14v14"/><path class="play" d="m7 4 12 8-12 8Z"/><path class="calibrate" d="M21 12h-4m-10 0H3m9-9v4m0 10v4m8-9a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0"/></svg>
        <span>暂停演示</span>
      </button>
      <button id="cam" disabled>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="13" height="12" rx="3"/><path d="m15 10 6-3v10l-6-3z"/><path class="slash" d="M3 3l18 18"/></svg>
        <span>开启摄像头</span>
      </button>
      <button id="prefs" aria-controls="panel" aria-expanded="false" title="动捕设置">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg><span>设置</span>
      </button>
    </div>
  </header>

  <main id="viewport" aria-label="角色预览">
    <div id="loading" role="status">正在载入动捕角色…</div>
    <div class="feedback ui">
      <div id="mode" class="glass" role="status"><i></i><span id="msg">动作演示中</span></div>
      <section id="readout" aria-label="跟踪状态" hidden>
        <button id="signals" class="glass" aria-controls="measures" aria-expanded="true">
          <span><i id="fd" class="dot"></i>面部</span><span><i id="bd" class="dot"></i>躯干</span><small id="fps"></small>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div id="measures" class="glass">
          <video class="off" id="input" autoplay playsinline muted></video>
          <label>眨眼<meter id="mb" value="0" max="1"></meter></label>
          <label>口型<meter id="mm" value="0" max="1"></meter></label>
          <label>肩部<meter id="ms" value="0" max="1"></meter></label>
          <div id="handLine" hidden><span><i id="hd" class="dot"></i>双手</span><span id="handCount">等待中</span></div>
          <button id="self" class="secondary">查看摄像头</button>
        </div>
      </section>
    </div>
    <button id="clean" class="ui glass" title="纯净画面 · 双击画面或按 Esc 恢复">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H6a2 2 0 0 0-2 2v3m16 0V6a2 2 0 0 0-2-2h-3M4 15v3a2 2 0 0 0 2 2h3m6 0h3a2 2 0 0 0 2-2v-3"/></svg>
      <span>纯净画面</span>
    </button>
    <div class="ui glass zoom" role="group" aria-label="缩放">
      <button id="zoomIn" aria-label="放大" title="放大"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
      <button id="scale" title="还原缩放" aria-label="还原缩放">100%</button>
      <button id="zoomOut" aria-label="缩小" title="缩小"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
    </div>
    <nav class="ui glass shots" aria-label="取景">
      <button data-shot="0" aria-pressed="true" class="selected"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20v-1c0-3 2-4.5 5-4.5h6c3 0 5 1.5 5 4.5v1"/></svg>半身</button>
      <button data-shot="1" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2"/><path d="M5 9.5 12 8l7 1.5M12 8v5m-4 8 4-8 4 8"/></svg>全身</button>
      <button data-shot="2" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M8 9v2m8-2v2m-7 4q3 3 6 0"/></svg>面部</button>
      <button id="zero" title="回正视角" aria-label="回正视角"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v6h6M4.6 9a8 8 0 1 1 .25 7"/></svg></button>
    </nav>
    <button id="back" title="恢复工具栏" aria-label="恢复工具栏"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/></svg></button>
  </main>

  <aside id="panel" class="ui" aria-label="动捕设置" hidden>
    <div id="grip"></div>
    <div id="avatarControls">
      <div class="identity">
        <canvas id="portrait" width="132" height="132" aria-hidden="true"></canvas>
        <div class="name"><strong id="modelName" dir="auto">S18 Husky</strong><small id="modelVersion">VRM 1.0</small></div>
        <input hidden type="file" id="vrmFile" accept=".vrm">
        <button id="importVRM" class="icon" aria-label="打开 VRM" title="打开本机 VRM">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></svg>
        </button>
        <button id="downloadVRM" class="icon" aria-label="下载 S18" title="下载 S18 · VRM 1.0">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></svg>
        </button>
        <button id="restore" class="icon" aria-label="恢复 S18" title="恢复 S18" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v6h6M4.6 9a8 8 0 1 1 .25 7"/></svg>
        </button>
        <button id="panelClose" class="icon" aria-label="关闭设置"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg></button>
      </div>
      <small id="modelStatus" role="status"></small>
    </div>
    <div role="tablist" aria-label="动捕选项">
      <button id="trackingTab" role="tab" data-tab="tracking" aria-selected="true" aria-controls="tracking">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="2"/></svg>追踪
      </button>
      <button id="motionTab" role="tab" data-tab="motion" aria-selected="false" aria-controls="tuning" tabindex="-1">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h5l3-8 4 16 3-8h5"/></svg>动作
      </button>
      <button id="sceneTab" role="tab" data-tab="scene" aria-selected="false" aria-controls="scene" tabindex="-1">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.6"/><path d="m4 18 5-5 3 3 4-5 5 6"/></svg>画面
      </button>
    </div>
    <div class="pages">
      <section id="tracking" role="tabpanel" aria-labelledby="trackingTab">
        <h2>追踪模型</h2>
        <div class="pick">
          <div class="line"><label for="faceModel">面部追踪</label><small id="faceStatus" role="status"></small></div>
          <div class="select">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V6a3 3 0 0 1 3-3h3m6 0h3a3 3 0 0 1 3 3v3M3 15v3a3 3 0 0 0 3 3h3m6 0h3a3 3 0 0 0 3-3v-3M8 9v2m8-2v2m-7 4q3 3 6 0"/></svg>
            <select id="faceModel" aria-describedby="faceStatus glrInfo"><option value="mediapipe">MediaPipe · 原版</option><option value="glr">GLR-Small · 增强</option></select>
          </div>
          <p id="glrInfo" hidden>保留原版头部跟踪，增强眼睑、视线与嘴型。首次从 <a href="https://huggingface.co/google/glr-v4" target="_blank" rel="noopener noreferrer">Hugging Face</a> 下载约 33 MB 模型，另需约 11 MB 运行库。</p>
        </div>
        <div class="pick">
          <div class="line"><label for="bodyModel">身体追踪</label><small id="bodyStatus" role="status"></small></div>
          <div class="select">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2"/><path d="m4 10 4-2h8l4 2M9 8l1 6-3 7m8-13-1 6 3 7m-7-7h4"/></svg>
            <select id="bodyModel" aria-describedby="bodyStatus hmrInfo"><option value="lite">Pose Lite · 原版</option><option value="hmr">InstantHMR · 70 点</option></select>
          </div>
          <p id="hmrInfo" hidden>Medium-commercial · Fit 1，首次从 Hugging Face 和 jsDelivr 下载约 125 MB。<a href="InstantHMR-SAM.txt" id="hmrLicense" target="_blank" rel="noopener noreferrer">SAM 许可协议</a></p>
        </div>
        <h2>肢体追踪</h2>
        <label class="switch"><span>手臂</span><input id="arms" type="checkbox" checked></label>
        <label class="switch"><span>双手与手指<small id="handStatus" role="status">开启后按需加载手部模型</small></span><input id="hands" type="checkbox" aria-describedby="handStatus"></label>
        <label class="switch"><span>双腿<small>需双脚完整入镜</small></span><input id="legs" type="checkbox" checked></label>
      </section>
      <section id="tuning" role="tabpanel" aria-labelledby="motionTab" hidden>
        <h2>动作响应</h2>
        <label class="adjust">口型幅度<output for="gain" id="gainValue"></output><input id="gain" aria-label="口型幅度" type="range" min=".45" max="2.3" step=".05" value="1.2"></label>
        <label class="adjust">动作平滑<output for="ease" id="easeValue"></output><input id="ease" aria-label="动作平滑" type="range" min="0" max="1" step=".01" value=".38"></label>
        <p>提高平滑度可减少抖动，快速动作会稍有延迟。</p>
        <button class="secondary" id="defaults"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v6h6M4.6 9a8 8 0 1 1 .25 7"/></svg>恢复默认值</button>
        <div id="enhanceRow" hidden>
          <h2>角色变形</h2>
          <label class="switch"><span>关节与吻部修正</span><input type="checkbox" id="enhanced" checked aria-describedby="driveInfo"></label>
          <small id="driveInfo"></small>
        </div>
      </section>
      <section id="scene" role="tabpanel" aria-labelledby="sceneTab" hidden>
        <h2>背景</h2>
        <div class="swatches" role="group" aria-label="背景">
          <button data-bg="" aria-pressed="true" class="selected"><i></i>柔光</button>
          <button data-bg="dark" aria-pressed="false"><i></i>深色</button>
          <button data-bg="green" aria-pressed="false"><i></i>绿幕</button>
        </div>
        <p>绿幕用于 OBS 色度键抠像，背景色为 #00EF42。</p>
        <h2>镜头</h2>
        <label class="switch"><span>匹配摄像头视角</span><input id="match" type="checkbox" aria-describedby="matchHint"></label>
        <div hidden id="lensPanel"><label class="adjust">长边视角<output for="lens" id="lensValue">68°</output><input id="lens" type="range" min="42" max="105" value="68" aria-label="摄像头长边视角"></label>
          <p id="matchHint">开启摄像头，站直并露出双肩后点「校准」。视角为估计值，可按镜头规格调整。选择固定景别会退出匹配。</p>
        </div>
        <h2>纯净画面</h2>
        <p>点预览右上角隐藏界面，双击画面或按 Esc 恢复。</p>
      </section>
    </div>
    <div class="privacy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5zM8.5 12l2.5 2.5 5-5"/></svg>摄像头画面仅在本机处理</div>
  </aside>
</div>
`;async function a2(e,t){let n=await fetch(e,{signal:t,cache:`force-cache`});if(n.status===404){let r=new URL(e,document.baseURI);r.searchParams.set(`retry`,`1`),n=await fetch(r,{signal:t,cache:`reload`})}if(!n.ok)throw Error(`Tracking assets: HTTP `+n.status);let r=await n.arrayBuffer(),i=new DataView(r).getUint32(0,!0),a=JSON.parse(new TextDecoder().decode(new Uint8Array(r,4,i))),o=4+i,s={};for(let[e,n]of a){t.throwIfAborted();let i=new Uint8Array(r,o,n),a=new Blob([i]).stream().pipeThrough(new DecompressionStream(`gzip`));s[e]=await new Response(a).arrayBuffer(),o+=n}return s}async function o2(e,t,n,r){let i=e.shadowRoot||e.attachShadow({mode:`open`});i.innerHTML=`<style>`+r2+`</style>`+i2;let a=i.querySelector(`.studio`);r.addEventListener(`abort`,()=>i.replaceChildren(),{once:!0});let o={base:n.tracking.url,hands:n.hands.url,hmr:n.hmr.url,glr:n.glr.url};await n2(a,t,function(e,t=`base`){return a2(o[t],e)},r)}export{o2 as mount};