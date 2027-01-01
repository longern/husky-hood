// Offline groom baker. Accumulate optical depth in a regular grid, then
// integrate cosine-weighted transmission and its tangent over a hemisphere.
#include <algorithm>
#include <cmath>
#include <vector>

struct Vec {
    float x, y, z;

    Vec operator+(Vec b) const { return {x+b.x, y+b.y, z+b.z}; }
    Vec operator-(Vec b) const { return {x-b.x, y-b.y, z-b.z}; }
    Vec operator*(float k) const { return {x*k, y*k, z*k}; }
    float dot(Vec b) const { return x*b.x + y*b.y + z*b.z; }
    Vec cross(Vec b) const { return {y*b.z-z*b.y, z*b.x-x*b.z, x*b.y-y*b.x}; }
    float norm() const { return std::sqrt(dot(*this)); }
};
static_assert(sizeof(Vec) == 3*sizeof(float));

struct Volume {
    int w, h, d;
    float size;
    Vec offset;
    std::vector<float> v;

    Volume(const int *dim, float s, Vec p)
        : w(dim[0]), h(dim[1]), d(dim[2]), size(s), offset(p), v(w*h*d, 0) {}

    Vec toGrid(Vec a) const { return (a-offset)*(1/size); }

    void deposit(Vec a, float value) {
        int x = floorf(a.x), y = floorf(a.y), z = floorf(a.z);
        if (x<0 || y<0 || z<0 || x+1>=w || y+1>=h || z+1>=d) return;
        float u = a.x-x, t = a.y-y, s = a.z-z;
        for (int k=0; k<2; ++k) for (int j=0; j<2; ++j) {
            int i = x + w*(y+j+h*(z+k));
            float scale = (j?t:1-t)*(k?s:1-s)*value;
            v[i] += scale*(1-u);
            v[i+1] += scale*u;
        }
    }

    float density(Vec a) const {
        int x = int(a.x), y = int(a.y), z = int(a.z);
        if (x<1 || y<1 || z<1 || x+1>=w || y+1>=h || z+1>=d) return 0;
        float u = a.x-x, t = a.y-y, s = a.z-z;
        int k = x+w*(y+h*z);
        auto row = [&](int i) { return v[i]+u*(v[i+1]-v[i]); };
        auto sheet = [&](int i) { return row(i)*(1-t)+row(i+w)*t; };
        return sheet(k)*(1-s)+sheet(k+w*h)*s;
    }

    // Subdivide large triangles so a thin surface cannot skip a voxel.
    void triangle(Vec a, Vec b, Vec c, float opacity) {
        a = toGrid(a);
        b = toGrid(b)-a;
        c = toGrid(c)-a;
        int n = std::max(1, int(std::max({b.norm(), c.norm(), (b-c).norm()})*1.12f));
        float inv = 1.f/n, mass = b.cross(c).norm()*.5f*opacity*inv*inv;
        for (int j=0; j<n; ++j) for (int i=0; i<n-j; ++i) {
            deposit(a+b*((j+.33333f)*inv)+c*((i+.33333f)*inv), mass);
            if (j+i+1<n) deposit(a+b*((j+.66667f)*inv)+c*((i+.66667f)*inv), mass);
        }
    }

    // Taper fibre mass at the edges and ends of a four-vertex ribbon.
    void blade(Vec a, Vec b, Vec c, Vec e, float opacity) {
        a = toGrid(a);
        b = toGrid(b);
        c = toGrid(c);
        e = toGrid(e);
        int nu = std::max(2, int((b-a).norm()*1.25f));
        int nv = std::max(3, int((c-a).norm()*1.25f));
        float area = ((b-a).cross(c-a).norm()+(b-e).cross(c-e).norm())*.5f;
        for (int j=0; j<nv; ++j) {
            float y = (j+.5f)/nv;
            Vec l = a*(1-y)+c*y, r = b*(1-y)+e*y;
            float crown = std::min(1.f,(1-y)*3.3f)*std::min(1.f,y*9.f);
            for (int i=0; i<nu; ++i) {
                float x = (i+.5f)/nu, f = (x-.5f)/(.365f-.125f*y);
                if (fabsf(f)>1) continue;
                deposit(l+(r-l)*x, area*opacity*crown*(1-f*f)*(3.22f/(nu*nv)));
            }
        }
    }
};

extern "C" void bake(const int *dim, float unit, const Vec *origin,
                     int nt, const Vec *tris, const float *weights,
                     int nf, const Vec *fur, const float *alpha,
                     int npts, const Vec *points, const Vec *nrms,
                     const float *reach, float *result, int rays) {
    Volume grid(dim, unit, *origin);
    for (int i=0; i<nt; ++i)
        grid.triangle(tris[3*i], tris[3*i+1], tris[3*i+2], weights[i]);
    for (int i=0; i<nf; ++i)
        grid.blade(fur[4*i], fur[4*i+1], fur[4*i+2], fur[4*i+3], alpha[i]);

    // Fibonacci sphere. Samples are shared between adjacent points.
    std::vector<Vec> directions;
    for (int i=0; i<rays; ++i) {
        float y = 1-2*(i+.5f)/rays, r = sqrtf(1-y*y);
        directions.push_back({r*cosf(2.39996323f*i), y, r*sinf(2.39996323f*i)});
    }
    for (int i=0; i<npts; ++i) {
        Vec start = grid.toGrid(points[i]), n = nrms[i], bent = {};
        float total = 0, exposed = 0, maxD = reach[i]/unit;
        for (Vec dir : directions) {
            float c = n.dot(dir);
            if (c<=0) continue;
            float tau = 0;
            Vec a = start+dir*.85f+n*.3f;
            for (float d=1; d<maxD; d+=1.16f) {
                tau += grid.density(a)*1.16f*(1-d*d/(maxD*maxD));
                if (tau>5.2f) break;
                a = a+dir*1.16f;
            }
            float e = c*expf(-tau);
            total += c;
            exposed += e;
            bent = bent+dir*e;
        }
        Vec delta = (bent-n*bent.dot(n))*(1/total);
        result[4*i] = exposed/total;
        result[4*i+1] = delta.x;
        result[4*i+2] = delta.y;
        result[4*i+3] = delta.z;
    }
}
